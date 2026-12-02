const SETTINGS_KEY = "pdfCombiner.settings.v1";

function defaultSettings(): Settings {
  return {
    mode: "single",
    outputName: "Combined",
    format: "pdf",
    destination: "download",
    customDirName: "",
    customDir: null,
    useSourceTree: false,
    includeSubfolders: false,
    bookmarks: true,
    startOddPage: false,
    skipUnreadable: false,
    title: "",
    author: "",
    subject: "",
    keywords: "",
    objectStreams: true,
  };
}

function sanitizeLoadedSettings(raw: any): Settings {
  const d = defaultSettings();
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(d) as (keyof Settings)[]) {
      if (k === "customDir") continue;
      if (raw[k] !== undefined && typeof raw[k] === typeof d[k]) (d as any)[k] = raw[k];
    }
  }
  d.customDir = null;
  d.customDirName = "";
  if (d.destination === "custom") d.destination = "download"; // handle is lost between sessions
  if (d.mode !== "single" && d.mode !== "perDoc") d.mode = "single";
  return d;
}

function loadSettings(): Settings {
  try {
    return sanitizeLoadedSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"));
  } catch {
    return defaultSettings();
  }
}

function serializeSettings(s: Settings): any {
  const { customDir, ...rest } = s;
  return rest;
}

function persistSettings(s: Settings): void {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(serializeSettings(s))); } catch { /* ignore */ }
}

type MoveKind = "top" | "up" | "down" | "bottom";

class ItemStore {
  items: PdfItem[] = [];
  private listeners: Array<() => void> = [];
  /** Fired when any store finished probing a file (lets the main list refresh after the wizard closed). */
  static anyProbe: Array<() => void> = [];

  onChange(fn: () => void): void { this.listeners.push(fn); }
  emit(): void { for (const l of this.listeners) l(); }

  /** Shallow copy (items are shared) used by the wizard as a draft list. */
  clone(): ItemStore {
    const c = new ItemStore();
    c.items = this.items.slice();
    return c;
  }

  addCandidates(cands: Candidate[]): number {
    for (const c of cands) {
      this.items.push({
        id: uid(),
        file: c.file,
        name: c.file.name,
        relPath: c.relPath,
        parentDir: c.parentDir,
        rootDir: c.rootDir,
        pages: null,
        application: "",
        status: "pending",
        error: "",
        modified: c.file.lastModified,
        size: c.file.size,
      });
    }
    if (cands.length) {
      this.emit();
      void this.probeAll();
    }
    return cands.length;
  }

  async probeAll(): Promise<void> {
    let it: PdfItem | undefined;
    while ((it = this.items.find((x) => x.status === "pending"))) {
      it.status = "probing";
      await probePdf(it);
      this.emit();
      for (const l of ItemStore.anyProbe) l();
      await tick();
    }
  }

  remove(ids: Set<string>): void {
    this.items = this.items.filter((i) => !ids.has(i.id));
    this.emit();
  }

  clear(): void {
    this.items = [];
    this.emit();
  }

  move(ids: Set<string>, how: MoveKind): void {
    const a = this.items;
    const sel = (i: number) => ids.has(a[i].id);
    if (how === "top") {
      this.items = [...a.filter((x) => ids.has(x.id)), ...a.filter((x) => !ids.has(x.id))];
    } else if (how === "bottom") {
      this.items = [...a.filter((x) => !ids.has(x.id)), ...a.filter((x) => ids.has(x.id))];
    } else if (how === "up") {
      for (let i = 1; i < a.length; i++) if (sel(i) && !sel(i - 1)) [a[i - 1], a[i]] = [a[i], a[i - 1]];
    } else {
      for (let i = a.length - 2; i >= 0; i--) if (sel(i) && !sel(i + 1)) [a[i + 1], a[i]] = [a[i], a[i + 1]];
    }
    this.emit();
  }

  /** Move the selected block so it is inserted before original index `index` (items.length = end). */
  moveTo(ids: Set<string>, index: number): void {
    const moving = this.items.filter((x) => ids.has(x.id));
    if (!moving.length) return;
    let adj = index;
    for (let i = 0; i < Math.min(index, this.items.length); i++) if (ids.has(this.items[i].id)) adj--;
    const rest = this.items.filter((x) => !ids.has(x.id));
    rest.splice(adj, 0, ...moving);
    this.items = rest;
    this.emit();
  }

  sort(key: SortKey, dir: 1 | -1): void {
    const val = (i: PdfItem): string | number => {
      switch (key) {
        case "name": return i.name;
        case "path": return i.relPath;
        case "app": return i.application;
        case "date": return i.modified;
        case "size": return i.size;
        case "pages": return i.pages ?? -1;
      }
    };
    const decorated = this.items.map((it, idx) => ({ it, idx }));
    decorated.sort((x, y) => {
      const a = val(x.it), b = val(y.it);
      const c = typeof a === "string" ? naturalCompare(a, b as string) : (a as number) - (b as number);
      return c !== 0 ? c * dir : x.idx - y.idx;
    });
    this.items = decorated.map((d) => d.it);
    this.emit();
  }
}
