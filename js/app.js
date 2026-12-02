"use strict";
class App {
    constructor(root) {
        this.root = root;
        this.store = new ItemStore();
        this.settings = loadSettings();
        this.running = false;
        this.list = new ListPanel(this.store, {
            columns: mainColumns(),
            includeSubfolders: () => this.settings.includeSubfolders,
            empty: () => this.emptyView(),
        });
        this.menu = new MenuBar(this.menuDefs());
        const tbBtn = (icon, label, title, fn, cls = "") => h("button", { type: "button", class: "tb-btn " + cls, title, onclick: fn }, h("span", { class: "ico", html: icon }), label ? h("span", null, label) : null);
        this.btnDelete = tbBtn(Icons.tbDelete(), "Delete File", "Remove the selected files (Delete)", () => this.list.removeSelected());
        const toolbar = h("div", { class: "toolbar" }, tbBtn(Icons.tbNew(), "", "New – clear the file list", () => this.store.clear(), "icon-only"), tbBtn(Icons.tbOpen(), "", "Open – load output settings from a file", () => this.loadSettingsFile(), "icon-only"), tbBtn(Icons.tbSave(), "", "Save – store the output settings in a file", () => this.saveSettingsFile(), "icon-only"), h("span", { class: "tb-sep" }), tbBtn(Icons.tbWizard(), "Wizard", "Start the wizard (F2)", () => this.wizard()), tbBtn(Icons.tbAdd(), "Add File", "Add PDF files (Ctrl+O)", () => this.addFiles()), this.btnDelete);
        this.btnConfigure = button("Configure", () => openWizard(this, "configure"), "wide");
        this.btnStaple = button("Staple", () => void this.run(), "wide");
        this.status = h("div", { class: "status" });
        const bottom = h("div", { class: "bottom" }, this.btnConfigure, this.status, this.btnStaple, button("Help", () => openHelp(), "wide help-btn"));
        root.append(this.menu.el, toolbar, h("div", { class: "main" }, this.list.el), bottom);
        this.store.onChange(() => this.refresh());
        this.list.onSelect = () => this.refresh();
        ItemStore.anyProbe.push(() => this.list.render());
        this.wireGlobalEvents();
        this.refresh();
    }
    // ------------------------------------------------------------------ UI pieces
    emptyView() {
        const circle = (icon, label, fn, title) => h("button", { type: "button", class: "circle", title, onclick: fn }, h("span", { class: "circle-ico", html: icon }), h("span", { class: "circle-lbl" }, label));
        return h("div", { class: "empty" }, circle(Icons.wizardBig(), "Start Wizard", () => this.wizard(), "Add files and choose the output step by step"), circle(Icons.addFilesBig(), "Add Files", () => this.addFiles(), "Choose PDF files from your computer"), circle(Icons.dragDropBig(), "Drag & Drop", () => toast("Drag PDF files or whole folders from Explorer into this window."), "Drop PDF files or folders anywhere in this window"));
    }
    menuDefs() {
        const noItems = () => this.store.items.length === 0;
        const noSel = () => this.list.selection.size === 0;
        return [
            { label: "File", items: [
                    { label: "New (clear list)", action: () => this.store.clear(), disabled: noItems },
                    { label: "Load Output Settings...", action: () => this.loadSettingsFile() },
                    { label: "Save Output Settings...", action: () => this.saveSettingsFile() },
                    { separator: true },
                    { label: "Add Files...", shortcut: "Ctrl+O", action: () => this.addFiles() },
                    { label: "Add Folder...", action: () => this.addFolder() },
                ] },
            { label: "Edit", items: [
                    { label: "Select All", shortcut: "Ctrl+A", action: () => this.list.selectAll(), disabled: noItems },
                    { label: "Delete File", shortcut: "Del", action: () => this.list.removeSelected(), disabled: noSel },
                    { separator: true },
                    { label: "Move to Top", shortcut: "Alt+Home", action: () => this.list.moveSelected("top"), disabled: noSel },
                    { label: "Move Up", shortcut: "Alt+↑", action: () => this.list.moveSelected("up"), disabled: noSel },
                    { label: "Move Down", shortcut: "Alt+↓", action: () => this.list.moveSelected("down"), disabled: noSel },
                    { separator: true },
                    { label: "Sort by Name", action: () => this.store.sort("name", 1), disabled: noItems },
                    { label: "Sort by Date Modified", action: () => this.store.sort("date", 1), disabled: noItems },
                ] },
            { label: "Run", items: [
                    { label: "Start Wizard", shortcut: "F2", action: () => this.wizard() },
                    { label: "Configure...", action: () => openWizard(this, "configure"), disabled: noItems },
                    { separator: true },
                    { label: "Staple", shortcut: "Ctrl+Enter", action: () => void this.run(), disabled: noItems },
                ] },
            { label: "Help", items: [
                    { label: "Help", action: () => openHelp() },
                    { label: "About", action: () => openAbout() },
                ] },
        ];
    }
    refresh() {
        const items = this.store.items;
        this.btnDelete.disabled = this.list.selection.size === 0;
        this.btnConfigure.disabled = items.length === 0;
        this.btnStaple.disabled = items.length === 0 || this.running;
        this.btnStaple.classList.toggle("primary", items.length > 0);
        if (!items.length) {
            this.status.textContent = "";
            return;
        }
        const pages = items.reduce((n, i) => n + (i.pages || 0), 0);
        const bad = items.filter((i) => i.status === "encrypted" || i.status === "error").length;
        const total = items.reduce((n, i) => n + i.size, 0);
        this.status.textContent = `${items.length} file${items.length === 1 ? "" : "s"} · ${pages} pages · ${fmtSize(total)}` + (bad ? ` · ${bad} unreadable` : "");
        this.status.classList.toggle("warn", bad > 0);
    }
    // ------------------------------------------------------------------ actions
    wizard() { openWizard(this, "wizard"); }
    async addFiles() {
        const c = await pickPdfFiles();
        if (c.length)
            this.store.addCandidates(c);
    }
    async addFolder() {
        try {
            const c = await pickPdfFolder(this.settings.includeSubfolders);
            if (c.length)
                this.store.addCandidates(c);
            else
                toast("No PDF files found in that folder.");
        }
        catch (e) {
            toast("Could not read the folder: " + ((e && e.message) || e), "error");
        }
    }
    commit(items, settings) {
        this.settings = settings;
        persistSettings(settings);
        this.store.items = items;
        this.store.emit();
        void this.store.probeAll();
    }
    saveSettingsFile() {
        const data = { app: "pdf-combiner", version: 1, settings: serializeSettings(this.settings), files: this.store.items.map((i) => i.name) };
        downloadBlob("pdf-combiner-settings.json", new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    }
    loadSettingsFile() {
        const input = h("input", { type: "file", accept: ".json,application/json", style: { display: "none" } });
        input.addEventListener("change", async () => {
            const f = input.files && input.files[0];
            input.remove();
            if (!f)
                return;
            try {
                const json = JSON.parse(await f.text());
                if (!json || json.app !== "pdf-combiner")
                    throw new Error("not a PDF Combiner settings file");
                this.settings = sanitizeLoadedSettings(json.settings);
                persistSettings(this.settings);
                toast("Output settings loaded.");
            }
            catch (e) {
                toast("Could not load settings: " + ((e && e.message) || e), "error");
            }
        });
        document.body.appendChild(input);
        input.click();
    }
    async run() {
        if (this.running)
            return;
        const items = this.store.items.slice();
        if (!items.length) {
            toast("Add at least one PDF first.", "error");
            return;
        }
        const s = { ...this.settings };
        s.outputName = sanitizeFileName(s.outputName.replace(/\.pdf$/i, "")) || "Combined";
        const problem = await preparePermissions(items, s);
        if (problem) {
            toast(problem, "error");
            openWizard(this, "configure");
            return;
        }
        this.running = true;
        this.refresh();
        const dlg = new ProgressDialog(s.mode === "single" ? "Combining PDFs" : "Processing PDFs");
        try {
            const outs = [];
            if (s.mode === "single") {
                const r = await buildPdf(items, s, (i, it) => dlg.set((i / items.length) * 0.9, `Adding ${it.name} (${i + 1} of ${items.length})`), () => dlg.cancelled);
                r.skipped.forEach((k) => dlg.log(`Skipped ${k.item.name}: ${k.reason}`, "warn"));
                dlg.log(`Combined ${r.used.length} file${r.used.length === 1 ? "" : "s"} into ${r.pages} pages (${fmtSize(r.bytes.length)}).`);
                outs.push({ name: s.outputName + ".pdf", bytes: r.bytes });
            }
            else {
                for (let i = 0; i < items.length; i++) {
                    try {
                        const r = await buildPdf([items[i]], s, (_k, it) => dlg.set((i / items.length) * 0.9, `Processing ${it.name} (${i + 1} of ${items.length})`), () => dlg.cancelled);
                        outs.push({ name: sanitizeFileName(baseName(items[i].name)) + ".pdf", bytes: r.bytes, item: items[i] });
                    }
                    catch (e) {
                        if (e instanceof CancelledError || !s.skipUnreadable)
                            throw e;
                        dlg.log(`Skipped ${items[i].name}: ${(e && e.message) || e}`, "warn");
                    }
                }
                if (!outs.length)
                    throw new Error("None of the selected files could be read.");
            }
            if (dlg.cancelled)
                throw new CancelledError();
            dlg.set(0.95, "Saving…");
            const lines = await deliverFiles(outs, items, s);
            lines.forEach((l) => dlg.log(l));
            dlg.done(`Done – ${outs.length} file${outs.length === 1 ? "" : "s"} created.`, true);
        }
        catch (e) {
            if (e instanceof CancelledError)
                dlg.done("Cancelled.", false);
            else {
                dlg.log(String((e && e.message) || e), "err");
                dlg.done("Failed – " + ((e && e.message) || e), false);
            }
        }
        finally {
            this.running = false;
            this.refresh();
        }
    }
    // ------------------------------------------------------------------ global events
    wireGlobalEvents() {
        const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");
        // Never let the browser navigate to a dropped PDF.
        document.addEventListener("dragover", (e) => { if (hasFiles(e)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = Modal.isOpen ? "none" : "copy";
        } });
        document.addEventListener("drop", async (e) => {
            if (!hasFiles(e))
                return;
            e.preventDefault();
            if (Modal.isOpen)
                return;
            const c = await collectFromDrop(e.dataTransfer, this.settings.includeSubfolders);
            if (c.length)
                this.store.addCandidates(c);
            else
                toast("No PDF files found in the dropped items.", "error");
        });
        document.addEventListener("keydown", (e) => {
            if (Modal.isOpen)
                return;
            const tag = e.target.tagName;
            const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o" && !e.shiftKey) {
                e.preventDefault();
                void this.addFiles();
            }
            else if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void this.run();
            }
            else if (e.key === "F2") {
                e.preventDefault();
                this.wizard();
            }
            else if (e.key === "Delete" && !typing && !e.target.closest(".lp-view"))
                this.list.removeSelected();
        });
    }
}
new App(document.getElementById("app"));
