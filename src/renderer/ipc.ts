import { Renderer } from "@freelensapp/extensions";

// A subclass of the host's IpcRenderer, so this extension's IPC instance is
// its own singleton slot (the host prefixes channels with the extension id).
// Created in onActivate; components reach it with PodFsIpc.getInstance().
export class PodFsIpc extends Renderer.Ipc {}
