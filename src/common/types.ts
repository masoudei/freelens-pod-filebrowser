// Types shared by the main and renderer entry points. Both tsconfig programs
// include this file; it must stay free of Node and DOM APIs.

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  permissions?: string;
  size?: number;
  isSymlink?: boolean;
  symlinkTarget?: string;
}

export interface FileContent {
  content: string;
  truncated: boolean;
  size: number;
  isBinary?: boolean;
}

export interface FileStat {
  type: "file" | "directory" | "symlink" | "other";
  size: number;
  permissions: string;
  modified: string;
}

export interface IpcResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
