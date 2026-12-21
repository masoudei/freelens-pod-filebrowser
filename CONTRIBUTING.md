# Contributing to freelens-pod-filebrowser

## Development Setup

```bash
git clone https://github.com/masoudei/freelens-pod-filebrowser.git
cd freelens-pod-filebrowser
pnpm install
pnpm build
pnpm pack
```

Load the `.tgz` in Freelens (Extensions → drag file).

For a rebuild-reload loop, register the project directory in Freelens
(Extensions → register directory) and run `pnpm dev:renderer` / `pnpm dev:main`
in watch mode: Freelens reloads the extension on every rebuild.

## Architecture Overview

```
IPC (main process)         Renderer (React + MobX)
    │                            │
    ├─ kubectl exec ────────►    ├─ file-tree.tsx
    │  (ls, cat, stat,           ├─ file-viewer.tsx
    │   head, rm, base64)        ├─ pod-fs-details.tsx
    │                            ├─ pod-fs-page.tsx
    │                            └─ pod-fs-icon.tsx
```

- **Main process** (`src/main/index.ts`): IPC handlers that run shell commands
  in pods, using the kubectl and cluster environment Freelens provides
  (`Main.Shell.getKubectlPath` / `Main.Shell.getEnvironment`)
- **Renderer**: React 19 + MobX 7 function components. React, MobX,
  mobx-react and Monaco are provided by the host — never bundle your own copy
- **No sidecars**: Everything runs through `kubectl exec` via the Freelens proxy

The build targets the Freelens v2 extension API (ESM entries, host-provided
libraries mapped onto `globalThis.FreelensExtensionApi`). See the
[migration guide](https://github.com/freelensapp/freelens/blob/main/docs/extensions/migrating-from-v1.md)
when changing API usage.

## Code Style

- TypeScript strict mode, one `tsconfig.json` per runtime environment
  (`src/main`: Node, `src/renderer`: browser) so Node APIs cannot leak into
  renderer code
- React 19 function components with hooks; `observer` from mobx-react
- SCSS Modules for styling; the host links the built `dist/renderer.css`
- No code comments unless necessary

## Pull Request Process

1. Fork and create a feature branch
2. Make your changes
3. Run `pnpm type:check` to verify types
4. Run `pnpm test` to verify the build and the bundle smoke test
5. Submit PR with description of changes

## Good First Issues

Check issues labeled `good first issue` for beginner-friendly tasks.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
