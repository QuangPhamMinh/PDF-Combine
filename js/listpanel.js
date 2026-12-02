"use strict";
const ROW_MIME = "application/x-pdf-combiner-row";
/** File list with reorder side-bar, multi-select, drag-reorder and file drop – used by the main window and the wizard. */
class ListPanel {
    constructor(store, opts) {
        this.store = store;
        this.opts = opts;
        this.selection = new Set();
        this.onSelect = () => { };
        this.rows = new Map();
        this.anchor = null;
        this.sortKey = null;
        this.sortDir = 1;
        this.btns = {};
        this.tpl = opts.columns.map((c) => c.width).join(" ");
        const mk = (key, icon, title, fn) => {
            const b = h("button", { type: "button", class: "side-btn", title, html: icon, onclick: fn });
            this.btns[key] = b;
            return b;
        };
        const side = h("div", { class: "side" }, mk("top", Icons.sideTop(), "Move to top (Alt+Home)", () => this.moveSelected("top")), mk("up", Icons.sideUp(), "Move up (Alt+↑)", () => this.moveSelected("up")), mk("down", Icons.sideDown(), "Move down (Alt+↓)", () => this.moveSelected("down")), mk("del", Icons.sideX(), "Remove selected (Delete)", () => this.removeSelected()));
        this.body = h("div", { class: "lp-body" });
        this.view = h("div", { class: "lp-view" + (opts.compact ? " compact" : ""), tabIndex: 0 }, this.body);
        this.el = h("div", { class: "listpanel" }, side, this.view);
        this.wireEvents();
        store.onChange(() => this.render());
        this.render();
    }
    get selectedIds() { return this.selection; }
    moveSelected(how) {
        if (this.selection.size)
            this.store.move(this.selection, how);
    }
    removeSelected() {
        if (!this.selection.size)
            return;
        const idx = this.store.items.findIndex((i) => this.selection.has(i.id));
        this.store.remove(this.selection);
        const next = this.store.items[Math.min(idx, this.store.items.length - 1)];
        this.selection = new Set(next ? [next.id] : []);
        this.anchor = next ? next.id : null;
        this.paintSelection();
    }
    selectAll() {
        this.selection = new Set(this.store.items.map((i) => i.id));
        this.paintSelection();
    }
    clearSelection() {
        this.selection.clear();
        this.paintSelection();
    }
    focus() { this.view.focus(); }
    // ---------------------------------------------------------------- rendering
    render() {
        const scroll = this.view.scrollTop;
        const items = this.store.items;
        for (const id of Array.from(this.selection))
            if (!items.some((i) => i.id === id))
                this.selection.delete(id);
        this.body.replaceChildren();
        this.rows.clear();
        this.view.classList.toggle("is-empty", items.length === 0);
        if (items.length === 0) {
            this.body.append(this.opts.empty ? this.opts.empty() : h("div", { class: "lp-hint" }, this.opts.hint || "Add files or drag PDFs here"));
        }
        else {
            this.head = h("div", { class: "lp-head", style: { gridTemplateColumns: this.tpl } }, ...this.opts.columns.map((c) => {
                const active = c.sort && this.sortKey === c.sort;
                return h("div", {
                    class: "lp-hcell" + (c.sort ? " sortable" : "") + (c.align ? " right" : ""),
                    title: c.sort ? "Click to sort" : undefined,
                    onclick: () => { if (c.sort)
                        this.sortBy(c.sort); },
                }, c.title, active ? h("span", { class: "sort-arrow" }, this.sortDir === 1 ? " ▲" : " ▼") : null);
            }));
            this.body.append(this.head);
            items.forEach((it) => {
                const row = h("div", {
                    class: "lp-row" + (it.status === "encrypted" || it.status === "error" ? " bad" : ""),
                    style: { gridTemplateColumns: this.tpl },
                    draggable: true,
                    title: it.error || undefined,
                }, ...this.opts.columns.map((c) => h("div", { class: "lp-cell" + (c.align ? " right" : "") }, c.cell(it))));
                row.dataset.id = it.id;
                row.addEventListener("click", (e) => this.onRowClick(e, it));
                row.addEventListener("dblclick", () => window.open(URL.createObjectURL(it.file), "_blank"));
                row.addEventListener("dragstart", (e) => this.onRowDragStart(e, it));
                row.addEventListener("dragend", () => this.clearDropMarks());
                this.rows.set(it.id, row);
                this.body.append(row);
            });
        }
        this.view.scrollTop = scroll;
        this.paintSelection();
    }
    paintSelection() {
        this.rows.forEach((row, id) => row.classList.toggle("selected", this.selection.has(id)));
        const n = this.store.items.length, any = this.selection.size > 0;
        this.btns.top.disabled = !any;
        this.btns.up.disabled = !any;
        this.btns.down.disabled = !any;
        this.btns.del.disabled = !any;
        this.el.classList.toggle("no-items", n === 0);
        this.onSelect();
    }
    sortBy(key) {
        if (this.sortKey === key)
            this.sortDir = this.sortDir === 1 ? -1 : 1;
        else {
            this.sortKey = key;
            this.sortDir = 1;
        }
        this.store.sort(key, this.sortDir);
    }
    // ---------------------------------------------------------------- selection
    onRowClick(e, it) {
        const items = this.store.items;
        if (e.shiftKey && this.anchor) {
            const a = items.findIndex((i) => i.id === this.anchor), b = items.findIndex((i) => i.id === it.id);
            const [lo, hi] = a < b ? [a, b] : [b, a];
            this.selection = new Set(items.slice(lo, hi + 1).map((i) => i.id));
        }
        else if (e.ctrlKey || e.metaKey) {
            if (!this.selection.delete(it.id))
                this.selection.add(it.id);
            this.anchor = it.id;
        }
        else {
            this.selection = new Set([it.id]);
            this.anchor = it.id;
        }
        this.paintSelection();
    }
    wireEvents() {
        this.body.addEventListener("click", (e) => { if (e.target === this.body)
            this.clearSelection(); });
        this.view.addEventListener("keydown", (e) => {
            const items = this.store.items;
            if (e.key === "Delete") {
                e.preventDefault();
                this.removeSelected();
            }
            else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
                e.preventDefault();
                this.selectAll();
            }
            else if (e.altKey && e.key === "ArrowUp") {
                e.preventDefault();
                this.moveSelected("up");
            }
            else if (e.altKey && e.key === "ArrowDown") {
                e.preventDefault();
                this.moveSelected("down");
            }
            else if (e.altKey && e.key === "Home") {
                e.preventDefault();
                this.moveSelected("top");
            }
            else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && items.length) {
                e.preventDefault();
                const cur = items.findIndex((i) => i.id === this.anchor);
                const nxt = Math.max(0, Math.min(items.length - 1, cur < 0 ? 0 : cur + (e.key === "ArrowDown" ? 1 : -1)));
                this.anchor = items[nxt].id;
                if (e.shiftKey) {
                    const base = items.findIndex((i) => this.selection.has(i.id));
                    const [lo, hi] = base < 0 || base > nxt ? [nxt, Math.max(base, nxt)] : [base, nxt];
                    this.selection = new Set(items.slice(lo, hi + 1).map((i) => i.id));
                }
                else
                    this.selection = new Set([this.anchor]);
                this.paintSelection();
                this.rows.get(this.anchor)?.scrollIntoView({ block: "nearest" });
            }
        });
        // Drag & drop of files from the OS and of rows inside the list.
        const isRowDrag = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes(ROW_MIME);
        const isFileDrag = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");
        this.view.addEventListener("dragover", (e) => {
            if (isRowDrag(e)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                this.markDrop(e.clientY);
            }
            else if (isFileDrag(e)) {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "copy";
                this.view.classList.add("drop-files");
            }
        });
        this.view.addEventListener("dragleave", (e) => {
            if (!this.view.contains(e.relatedTarget)) {
                this.view.classList.remove("drop-files");
                this.clearDropMarks();
            }
        });
        this.view.addEventListener("drop", async (e) => {
            this.view.classList.remove("drop-files");
            if (isRowDrag(e)) {
                e.preventDefault();
                const idx = this.dropIndex(e.clientY);
                this.clearDropMarks();
                this.store.moveTo(this.selection, idx);
            }
            else if (isFileDrag(e)) {
                e.preventDefault();
                e.stopPropagation();
                const cands = await collectFromDrop(e.dataTransfer, this.opts.includeSubfolders());
                if (cands.length)
                    this.store.addCandidates(cands);
                else
                    toast("No PDF files found in the dropped items.", "error");
            }
        });
    }
    onRowDragStart(e, it) {
        if (!this.selection.has(it.id)) {
            this.selection = new Set([it.id]);
            this.anchor = it.id;
            this.paintSelection();
        }
        e.dataTransfer.setData(ROW_MIME, "1");
        e.dataTransfer.effectAllowed = "move";
        this.selection.forEach((id) => this.rows.get(id)?.classList.add("dragging"));
    }
    dropIndex(clientY) {
        const items = this.store.items;
        for (let i = 0; i < items.length; i++) {
            const r = this.rows.get(items[i].id).getBoundingClientRect();
            if (clientY < r.top + r.height / 2)
                return i;
        }
        return items.length;
    }
    markDrop(clientY) {
        this.clearDropMarks();
        const idx = this.dropIndex(clientY), items = this.store.items;
        if (idx < items.length)
            this.rows.get(items[idx].id)?.classList.add("drop-before");
        else if (items.length)
            this.rows.get(items[items.length - 1].id)?.classList.add("drop-after");
    }
    clearDropMarks() {
        this.rows.forEach((r) => r.classList.remove("drop-before", "drop-after", "dragging"));
    }
}
/** Column sets */
function nameCell(it) {
    const icon = it.status === "encrypted" || it.status === "error" ? Icons.warn() : Icons.pdf();
    return h("span", { class: "name-cell" }, h("span", { class: "ico", html: icon }), h("span", { class: "nm" }, it.name));
}
function appCell(it) {
    return it.status === "pending" || it.status === "probing" ? "…" : it.application;
}
function mainColumns() {
    return [
        { key: "name", title: "Filename", width: "minmax(180px, 2.2fr)", sort: "name", cell: nameCell },
        { key: "pages", title: "Pages", width: "60px", sort: "pages", align: "right", cell: (i) => (i.pages !== null ? String(i.pages) : i.status === "encrypted" || i.status === "error" ? "—" : "…") },
        { key: "path", title: "Path", width: "minmax(100px, 1.4fr)", sort: "path", cell: (i) => i.relPath || "(selected file)" },
        { key: "app", title: "Application", width: "minmax(110px, 1.2fr)", sort: "app", cell: appCell },
        { key: "date", title: "Last Modified", width: "140px", sort: "date", cell: (i) => fmtDate(i.modified) },
        { key: "size", title: "Size", width: "70px", sort: "size", align: "right", cell: (i) => fmtSize(i.size) },
    ];
}
function wizardColumns() {
    return [
        { key: "name", title: "Filename", width: "minmax(110px, 1.3fr)", sort: "name", cell: nameCell },
        { key: "path", title: "Path", width: "minmax(70px, 0.9fr)", sort: "path", cell: (i) => i.relPath || "(selected file)" },
        { key: "app", title: "Application", width: "minmax(80px, 1fr)", sort: "app", cell: appCell },
        { key: "date", title: "Last Modified", width: "118px", sort: "date", cell: (i) => fmtDate(i.modified) },
    ];
}
