const PDF_RE = /\.pdf$/i;
const isPdfFile = (f: File): boolean => PDF_RE.test(f.name) || f.type === "application/pdf";

function supportsDirPicker(): boolean {
  return typeof (window as any).showDirectoryPicker === "function";
}

function sortCandidates(list: Candidate[]): Candidate[] {
  return list.sort((a, b) => naturalCompare(a.relPath + "/" + a.file.name, b.relPath + "/" + b.file.name));
}

/** "Add Files..." – classic file input (works everywhere). */
function pickPdfFiles(): Promise<Candidate[]> {
  return new Promise((resolve) => {
    const input = h("input", { type: "file", multiple: true, accept: ".pdf,application/pdf", style: { display: "none" } });
    input.addEventListener("change", () => {
      const files = Array.from(input.files || []).filter(isPdfFile);
      input.remove();
      resolve(files.map((file) => ({ file, relPath: "", parentDir: null, rootDir: null })));
    });
    input.addEventListener("cancel", () => { input.remove(); resolve([]); });
    document.body.appendChild(input);
    input.click();
  });
}

/** "Add Folder..." – File System Access API when available, webkitdirectory otherwise. */
async function pickPdfFolder(includeSubfolders: boolean): Promise<Candidate[]> {
  if (supportsDirPicker()) {
    try {
      const dir: FsHandle = await (window as any).showDirectoryPicker({ id: "pdf-combiner-src", mode: "read" });
      const out: Candidate[] = [];
      await walkDirHandle(dir, dir.name, includeSubfolders, out, dir);
      return sortCandidates(out);
    } catch (e: any) {
      if (e && e.name === "AbortError") return [];
      throw e;
    }
  }
  return new Promise((resolve) => {
    const input = h("input", { type: "file", webkitdirectory: true, multiple: true, style: { display: "none" } });
    input.setAttribute("webkitdirectory", "");
    input.addEventListener("change", () => {
      const out: Candidate[] = [];
      for (const file of Array.from(input.files || [])) {
        if (!isPdfFile(file)) continue;
        const rel = (file as any).webkitRelativePath as string || file.name;
        const parts = rel.split("/");
        parts.pop();
        if (!includeSubfolders && parts.length > 1) continue;
        out.push({ file, relPath: parts.join("/"), parentDir: null, rootDir: null });
      }
      input.remove();
      resolve(sortCandidates(out));
    });
    input.addEventListener("cancel", () => { input.remove(); resolve([]); });
    document.body.appendChild(input);
    input.click();
  });
}

async function walkDirHandle(dir: FsHandle, rel: string, include: boolean, out: Candidate[], root: FsHandle): Promise<void> {
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === "file") {
      if (PDF_RE.test(name)) out.push({ file: await handle.getFile(), relPath: rel, parentDir: dir, rootDir: root });
    } else if (include) {
      await walkDirHandle(handle, rel + "/" + name, include, out, root);
    }
  }
}

function readAllEntries(reader: any): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const all: any[] = [];
    const next = () => reader.readEntries((batch: any[]) => {
      if (!batch.length) resolve(all);
      else { all.push(...batch); next(); }
    }, reject);
    next();
  });
}

async function walkEntry(entry: any, rel: string, include: boolean, out: Candidate[]): Promise<void> {
  if (entry.isFile) {
    if (!PDF_RE.test(entry.name)) return;
    const file: File = await new Promise((res, rej) => entry.file(res, rej));
    out.push({ file, relPath: rel, parentDir: null, rootDir: null });
  } else if (entry.isDirectory) {
    const children = await readAllEntries(entry.createReader());
    for (const c of children) {
      if (c.isDirectory && !include) continue;
      await walkEntry(c, c.isDirectory ? rel + "/" + c.name : rel, include, out);
    }
  }
}

/** Handles files and folders dropped from Explorer. */
async function collectFromDrop(dt: DataTransfer, includeSubfolders: boolean): Promise<Candidate[]> {
  const items = Array.from(dt.items).filter((i) => i.kind === "file");
  // DataTransfer is only valid synchronously – grab everything first.
  const handles = items.map((i) => ((i as any).getAsFileSystemHandle ? (i as any).getAsFileSystemHandle() : Promise.resolve(null)));
  const entries = items.map((i) => ((i as any).webkitGetAsEntry ? (i as any).webkitGetAsEntry() : null));
  const files = items.map((i) => i.getAsFile());

  const out: Candidate[] = [];
  for (let k = 0; k < items.length; k++) {
    let handle: FsHandle | null = null;
    try { handle = await handles[k]; } catch { handle = null; }
    if (handle && handle.kind === "directory") {
      await walkDirHandle(handle, handle.name, includeSubfolders, out, handle);
    } else if (entries[k] && entries[k].isDirectory) {
      await walkEntry(entries[k], entries[k].name, includeSubfolders, out);
    } else {
      const f = handle && handle.kind === "file" ? await handle.getFile() : files[k];
      if (f && isPdfFile(f)) out.push({ file: f, relPath: "", parentDir: null, rootDir: null });
    }
  }
  return sortCandidates(out);
}

async function pickOutputFolder(): Promise<FsHandle | null> {
  try {
    return await (window as any).showDirectoryPicker({ id: "pdf-combiner-out", mode: "readwrite" });
  } catch (e: any) {
    if (e && e.name === "AbortError") return null;
    throw e;
  }
}

async function ensureWritable(dir: FsHandle): Promise<boolean> {
  const opts = { mode: "readwrite" };
  if ((await dir.queryPermission(opts)) === "granted") return true;
  return (await dir.requestPermission(opts)) === "granted";
}
