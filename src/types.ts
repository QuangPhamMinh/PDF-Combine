// Third-party libraries are loaded as globals from js/vendor/*.min.js
declare const PDFLib: typeof import("pdf-lib");
declare const JSZip: typeof import("jszip");

/** File System Access API handles (Chromium) – typed loosely on purpose. */
type FsHandle = any;

/** A PDF discovered by Add Files / Add Folder / Drag & Drop. */
interface Candidate {
  file: File;
  /** Directory part of the path relative to the picked root, e.g. "Reports/2026". "" for loose files. */
  relPath: string;
  /** Handle of the folder that contains the file (only when picked through the File System Access API). */
  parentDir: FsHandle | null;
  /** Handle of the folder the user picked / dropped. */
  rootDir: FsHandle | null;
}

type ItemStatus = "pending" | "probing" | "ok" | "encrypted" | "error";

interface PdfItem {
  id: string;
  file: File;
  name: string;
  relPath: string;
  parentDir: FsHandle | null;
  rootDir: FsHandle | null;
  pages: number | null;
  application: string;
  status: ItemStatus;
  error: string;
  modified: number;
  size: number;
}

type OutputMode = "single" | "perDoc";
type Destination = "download" | "source" | "custom";
type SortKey = "name" | "path" | "app" | "date" | "size" | "pages";

interface Settings {
  mode: OutputMode;
  outputName: string;
  format: "pdf";
  destination: Destination;
  customDirName: string;
  /** Not persisted – folder handle chosen with the "..." button. */
  customDir: FsHandle | null;
  useSourceTree: boolean;
  includeSubfolders: boolean;
  // Options...
  bookmarks: boolean;
  startOddPage: boolean;
  skipUnreadable: boolean;
  // Advanced...
  title: string;
  author: string;
  subject: string;
  keywords: string;
  objectStreams: boolean;
}

interface OutFile {
  name: string;
  bytes: Uint8Array;
  item?: PdfItem;
}
