// Smoke test for the built extension, runnable with plain Node:
//   pnpm build && node scripts/smoke.mjs
//
// It loads dist/main.js against a stub of the host API (globalThis.
// FreelensExtensionApi), activates the extension, and drives its IPC handlers
// through a fake kubectl, so the wiring the migration touched — Shell env,
// channel registration, ls parsing — is checked without Freelens or a cluster.
//
// The renderer bundle is covered by `pnpm type:check` and by loading the
// extension in Freelens 2.x; it needs the host window and cannot run here.

import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const LS_LA_OUTPUT = [
  "total 4",
  "drwxr-xr-x 2 root root 4096 Dec 21 10:00 .",
  "drwxr-xr-x 1 root root 4096 Dec 21 10:00 ..",
  "-rw-r--r-- 1 root root  123 Dec 21 10:00 app.log",
  "drwxr-xr-x 2 root root 4096 Dec 21 10:00 conf.d",
  "lrwxrwxrwx 1 root root   11 Dec 21 10:00 link -> /etc/hosts",
].join("\n");

const tmp = mkdtempSync(join(tmpdir(), "pod-fs-smoke-"));
const fakeKubectl = join(tmp, "kubectl");

// A kubectl stand-in: answers `ls -la` with canned output and records its
// argv, so the test can assert the extension passed the right arguments.
writeFileSync(
  fakeKubectl,
  `#!/bin/sh
echo "$@" >> "${join(tmp, "argv.log")}"
case "$*" in
  *"ls -la"*) cat <<'EOF'
${LS_LA_OUTPUT}
EOF
;;
  *cat*) printf 'hello from pod';;
  *stat*) printf '14';;
esac
`,
);
chmodSync(fakeKubectl, 0o755);

// --- host API stub ---------------------------------------------------------

class StubIpc {
  static instances = [];
  constructor(extension) {
    this.extension = extension;
    this.handlers = new Map();
  }
  static createInstance(extension) {
    const instance = new this(extension);
    StubIpc.instances.push(instance);
    return instance;
  }
  handle(channel, handler) {
    this.handlers.set(channel, handler);
  }
}

class StubLensExtension {
  constructor(installed) {
    this.installed = installed;
  }
}

globalThis.FreelensExtensionApi = {
  Main: {
    LensExtension: StubLensExtension,
    Ipc: StubIpc,
    Shell: {
      getKubectlPath: async () => fakeKubectl,
      getEnvironment: async () => ({ PATH: process.env.PATH, KUBECONFIG: "/stub/kubeconfig" }),
    },
  },
};

// --- run -------------------------------------------------------------------

const { default: PodFilesystemMain, parseLsLaOutput } = await import(
  pathToFileURL(join(process.cwd(), "dist/main.js")).href
);

// parseLsLaOutput, direct
const parsed = parseLsLaOutput(LS_LA_OUTPUT, "/var/log/");
assert.equal(parsed.length, 3, "ls -la parses three entries, skipping . and ..");
assert.deepEqual(
  parsed.map((e) => e.name),
  ["app.log", "conf.d", "link"],
);
assert.equal(parsed[0].size, 123);
assert.equal(parsed[0].permissions, "-rw-r--r--");
assert.equal(parsed[1].isDirectory, true);
assert.equal(parsed[2].isSymlink, true);
assert.equal(parsed[2].symlinkTarget, "/etc/hosts");
assert.equal(parsed[2].path, "/var/log/link");

// onActivate registers every channel the renderer invokes
const extension = new PodFilesystemMain({ id: "smoke" });
await extension.onActivate();

const ipc = StubIpc.instances.at(-1);
assert.ok(ipc, "an Ipc instance was created");
assert.deepEqual(
  [...ipc.handlers.keys()].sort(),
  ["deletePath", "downloadFile", "listDir", "readFile", "statPath", "uploadFile"],
  "all six RPC channels registered",
);

// listDir through the handler, via the fake kubectl
const listResult = await ipc.handlers.get("listDir")(null, "cluster-1", "default", "web-0", "app", "/var/log/");
assert.equal(listResult.success, true, `listDir failed: ${listResult.error}`);
assert.equal(listResult.data.length, 3);
assert.equal(listResult.data[0].name, "app.log");

const argv = readFileSync(join(tmp, "argv.log"), "utf8");
assert.match(argv, /exec web-0 -n default -c app -- ls -la --color=never \/var\/log\//, "kubectl exec arguments");

// readFile through the handler
const readResult = await ipc.handlers.get("readFile")(null, "cluster-1", "default", "web-0", "app", "/var/log/app.log");
assert.equal(readResult.success, true, `readFile failed: ${readResult.error}`);
assert.equal(readResult.data.content, "hello from pod");
assert.equal(readResult.data.isBinary, false);

rmSync(tmp, { recursive: true, force: true });
console.log("smoke: ok — manifest wiring, ls parsing, and IPC handlers all pass");
