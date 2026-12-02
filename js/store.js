"use strict";
const SETTINGS_KEY = "pdfCombiner.settings.v1";
function defaultSettings() {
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
function sanitizeLoadedSettings(raw) {
    const d = defaultSettings();
    if (raw && typeof raw === "object") {
        for (const k of Object.keys(d)) {
            if (k === "customDir")
                continue;
            if (raw[k] !== undefined && typeof raw[k] === typeof d[k])
                d[k] = raw[k];
        }
    }
    d.customDir = null;
    d.customDirName = "";
    if (d.destination === "custom")
        d.destination = "download"; // handle is lost between sessions
    if (d.mode !== "single" && d.mode !== "perDoc")
        d.mode = "single";
    return d;
}
function loadSettings() {
    try {
        return sanitizeLoadedSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"));
    }
    catch {
        return defaultSettings();
    }
}
function serializeSettings(s) {
    const { customDir, ...rest } = s;
    return rest;
}
function persistSettings(s) {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(serializeSettings(s)));
    }
    catch { /* ignore */ }
}
class ItemStore {
    constructor() {
        this.items = [];
        this.listeners = [];
    }
    onChange(fn) { this.listeners.push(fn); }
    emit() { for (const l of this.listeners)
        l(); }
    /** Shallow copy (items are shared) used by the wizard as a draft list. */
    clone() {
        const c = new ItemStore();
        c.items = this.items.slice();
        return c;
    }
    addCandidates(cands) {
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
    async probeAll() {
        let it;
        while ((it = this.items.find((x) => x.status === "pending"))) {
            it.status = "probing";
            await probePdf(it);
            this.emit();
            for (const l of ItemStore.anyProbe)
                l();
            await tick();
        }
    }
    remove(ids) {
        this.items = this.items.filter((i) => !ids.has(i.id));
        this.emit();
    }
    clear() {
        this.items = [];
        this.emit();
    }
    move(ids, how) {
        const a = this.items;
        const sel = (i) => ids.has(a[i].id);
        if (how === "top") {
            this.items = [...a.filter((x) => ids.has(x.id)), ...a.filter((x) => !ids.has(x.id))];
        }
        else if (how === "bottom") {
            this.items = [...a.filter((x) => !ids.has(x.id)), ...a.filter((x) => ids.has(x.id))];
        }
        else if (how === "up") {
            for (let i = 1; i < a.length; i++)
                if (sel(i) && !sel(i - 1))
                    [a[i - 1], a[i]] = [a[i], a[i - 1]];
        }
        else {
            for (let i = a.length - 2; i >= 0; i--)
                if (sel(i) && !sel(i + 1))
                    [a[i + 1], a[i]] = [a[i], a[i + 1]];
        }
        this.emit();
    }
    /** Move the selected block so it is inserted before original index `index` (items.length = end). */
    moveTo(ids, index) {
        const moving = this.items.filter((x) => ids.has(x.id));
        if (!moving.length)
            return;
        let adj = index;
        for (let i = 0; i < Math.min(index, this.items.length); i++)
            if (ids.has(this.items[i].id))
                adj--;
        const rest = this.items.filter((x) => !ids.has(x.id));
        rest.splice(adj, 0, ...moving);
        this.items = rest;
        this.emit();
    }
    sort(key, dir) {
        const val = (i) => {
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
            const c = typeof a === "string" ? naturalCompare(a, b) : a - b;
            return c !== 0 ? c * dir : x.idx - y.idx;
        });
        this.items = decorated.map((d) => d.it);
        this.emit();
    }
}
/** Fired when any store finished probing a file (lets the main list refresh after the wizard closed). */
ItemStore.anyProbe = [];
