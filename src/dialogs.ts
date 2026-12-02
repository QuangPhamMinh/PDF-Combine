function checkbox(label: string, checked: boolean, onChange: (v: boolean) => void, hint?: string): HTMLLabelElement {
  const input = h("input", { type: "checkbox", checked, onchange: () => onChange(input.checked) });
  return h("label", { class: "chk" }, input, h("span", null, label, hint ? h("small", null, hint) : null));
}

function radio(name: string, label: string, checked: boolean, onChange: () => void, disabled = false, title = ""): HTMLLabelElement {
  const input = h("input", { type: "radio", name, checked, disabled, onchange: () => { if (input.checked) onChange(); } });
  return h("label", { class: "rad" + (disabled ? " disabled" : ""), title: title || undefined }, input, h("span", null, label));
}

function group(legend: string, ...children: Child[]): HTMLElement {
  return h("fieldset", { class: "grp" }, h("legend", null, legend), ...children);
}

function field(label: string, input: HTMLElement): HTMLElement {
  return h("label", { class: "fld" }, h("span", null, label), input);
}

// ------------------------------------------------------------------ Options...
function openOptions(draft: Settings): void {
  const t = { bookmarks: draft.bookmarks, startOddPage: draft.startOddPage, skipUnreadable: draft.skipUnreadable, includeSubfolders: draft.includeSubfolders };
  const m = new Modal("Options", { width: 440 });
  m.body.append(
    h("div", { class: "opts" },
      checkbox("Add a bookmark for each source file", t.bookmarks, (v) => (t.bookmarks = v), "Creates a PDF outline entry that jumps to the first page of every file."),
      checkbox("Start every file on an odd (right-hand) page", t.startOddPage, (v) => (t.startOddPage = v), "Inserts a blank page when needed – useful for double-sided printing."),
      checkbox("Skip files that cannot be read", t.skipUnreadable, (v) => (t.skipUnreadable = v), "Otherwise the job stops at the first damaged or password-protected file."),
      checkbox("Include subfolders when adding folders", t.includeSubfolders, (v) => (t.includeSubfolders = v))));
  m.footer.append(h("span", { class: "spacer" }),
    button("OK", () => { Object.assign(draft, t); m.close(); }, "default"),
    button("Cancel", () => m.close()));
  m.open();
}

// ------------------------------------------------------------------ Advanced...
function openAdvanced(draft: Settings): void {
  const t = { title: draft.title, author: draft.author, subject: draft.subject, keywords: draft.keywords, objectStreams: draft.objectStreams };
  const inp = (key: "title" | "author" | "subject" | "keywords") =>
    h("input", { type: "text", class: "txt", value: t[key], oninput: (e: Event) => (t[key] = (e.target as HTMLInputElement).value) });
  const m = new Modal("Advanced output settings", { width: 460 });
  m.body.append(
    group("Document properties of the output file",
      field("Title", inp("title")), field("Author", inp("author")),
      field("Subject", inp("subject")), field("Keywords", inp("keywords"))),
    group("File structure",
      checkbox("Compress file structure (object streams)", t.objectStreams, (v) => (t.objectStreams = v), "Smaller files; very old PDF readers may not support it.")));
  m.footer.append(h("span", { class: "spacer" }),
    button("OK", () => { Object.assign(draft, t); m.close(); }, "default"),
    button("Cancel", () => m.close()));
  m.open();
}

// ------------------------------------------------------------------ Wizard / Configure
interface WizardHost {
  store: ItemStore;
  settings: Settings;
  /** Apply the draft to the main window. */
  commit(items: PdfItem[], settings: Settings): void;
  run(): void;
}

function openWizard(host: WizardHost, mode: "wizard" | "configure"): void {
  const draft: Settings = { ...host.settings };
  const store = host.store.clone();
  const m = new Modal("PDF Combiner", { width: 560, className: "wizard" });
  const fsOk = supportsDirPicker();
  const fsHint = fsOk ? "" : "Not available in this browser – use Microsoft Edge or Google Chrome.";

  // ---- Step 1
  let panel: ListPanel | null = null;
  if (mode === "wizard") {
    panel = new ListPanel(store, {
      columns: wizardColumns(), compact: true, includeSubfolders: () => draft.includeSubfolders,
      hint: "Add folders or files – or drop them here",
    });
    const inclChk = checkbox("Include Subfolders", draft.includeSubfolders, (v) => (draft.includeSubfolders = v));
    const addFolder = button("Add Folder...", async () => {
      try { const c = await pickPdfFolder(draft.includeSubfolders); if (c.length) store.addCandidates(c); }
      catch (e: any) { toast("Could not read the folder: " + (e && e.message || e), "error"); }
    }, "wide");
    const addFiles = button("Add Files...", async () => { const c = await pickPdfFiles(); if (c.length) store.addCandidates(c); }, "wide");
    m.body.append(group("Step 1: Add source folders and files",
      panel.el,
      h("div", { class: "row between" }, h("div", { class: "row" }, addFolder, addFiles, inclChk), button("Options...", () => openOptions(draft), "wide"))));
  }

  // ---- Step 2
  const rSingle = radio("mode", "One Output File", draft.mode === "single", () => { draft.mode = "single"; refresh(); });
  const rPer = radio("mode", "One Output File Per Document", draft.mode === "perDoc", () => { draft.mode = "perDoc"; refresh(); });
  const nameInput = h("input", { type: "text", class: "txt grow", value: draft.outputName, placeholder: "Combined", oninput: () => (draft.outputName = nameInput.value) });
  const fmt = h("select", { class: "sel", title: "Output format" }, h("option", { value: "pdf" }, "pdf"));
  m.body.append(group("Step 2: Select Output",
    h("div", { class: "row" }, rSingle, nameInput, fmt),
    h("div", { class: "row between" }, rPer, button("Advanced...", () => openAdvanced(draft), "wide"))));

  // ---- Step 3
  const rDown = radio("dest", "Download through the browser", draft.destination === "download", () => { draft.destination = "download"; refresh(); });
  const rSrc = radio("dest", "Use source file folder", draft.destination === "source", () => { draft.destination = "source"; refresh(); }, !fsOk,
    fsHint || "Works for files added with “Add Folder” or by dropping a folder – the browser asks for permission to write there.");
  const rCust = radio("dest", "Pick Custom Folder", draft.destination === "custom", () => { draft.destination = "custom"; refresh(); }, !fsOk, fsHint);
  const pathInput = h("input", { type: "text", class: "txt grow", readOnly: true, value: draft.customDirName, placeholder: "No folder selected" });
  const browse = h("button", { type: "button", class: "btn small", title: fsHint || "Choose output folder", disabled: !fsOk, onclick: async () => {
    try {
      const dir = await pickOutputFolder();
      if (dir) { draft.customDir = dir; draft.customDirName = dir.name; draft.destination = "custom"; (rCust.firstChild as HTMLInputElement).checked = true; refresh(); }
    } catch (e: any) { toast("Could not open the folder: " + (e && e.message || e), "error"); }
  } }, "...");
  const treeChk = checkbox("Use source file folder tree", draft.useSourceTree, (v) => (draft.useSourceTree = v));
  const treeInput = treeChk.querySelector("input") as HTMLInputElement;
  m.body.append(group("Step 3: Set Output Folder",
    h("div", { class: "row" }, rDown),
    h("div", { class: "row" }, rSrc),
    h("div", { class: "row" }, rCust, pathInput, browse),
    h("div", { class: "row indent" }, treeChk)));

  function refresh(): void {
    nameInput.disabled = draft.mode !== "single";
    pathInput.value = draft.customDirName;
    treeInput.disabled = !(draft.destination === "custom" && draft.mode === "perDoc");
    treeChk.classList.toggle("disabled", treeInput.disabled);
  }
  refresh();

  // ---- footer
  const commit = () => host.commit(store.items, draft);
  m.footer.append(
    button("Create File", () => {
      if (!store.items.length) { toast("Add at least one PDF first.", "error"); return; }
      commit(); m.close(); host.run();
    }, "wide"),
    h("span", { class: "spacer" }),
    button("OK", () => { commit(); m.close(); }, "default"),
    button("Cancel", () => m.close()));
  m.open();
  panel?.focus();
}

// ------------------------------------------------------------------ Help / About
function openHelp(): void {
  const m = new Modal("Help", { width: 540 });
  m.body.append(h("div", { class: "help" },
    h("h3", null, "Combining PDFs in four steps"),
    h("ol", null,
      h("li", null, h("b", null, "Add"), " PDFs with ", h("i", null, "Add Files"), ", ", h("i", null, "Add Folder"), " or by dragging them (or whole folders) into the window."),
      h("li", null, h("b", null, "Order"), " them with the arrow buttons on the left, by dragging rows, or by clicking a column header to sort."),
      h("li", null, h("b", null, "Configure"), " the output – one combined file or one file per document, and where it goes."),
      h("li", null, "Press ", h("b", null, "Staple"), ". Everything is processed locally in your browser; no file is uploaded.")),
    h("h3", null, "Keyboard shortcuts"),
    h("table", { class: "keys" },
      ...[
        ["Ctrl+O", "Add files"], ["F2", "Start wizard"], ["Ctrl+Enter", "Staple"],
        ["Delete", "Remove selected files"], ["Ctrl+A", "Select all"], ["Alt+↑ / Alt+↓", "Move selected up / down"], ["Alt+Home", "Move selected to top"],
        ["Double-click", "Preview the PDF in a new tab"],
      ].map(([k, v]) => h("tr", null, h("td", null, h("kbd", null, k)), h("td", null, v)))),
    h("h3", null, "Good to know"),
    h("ul", null,
      h("li", null, "“Use source file folder” and “Pick Custom Folder” need a Chromium-based browser (Edge, Chrome). Elsewhere the result is downloaded."),
      h("li", null, "Password-protected PDFs are flagged in the list; enable ", h("i", null, "Skip files that cannot be read"), " in Options to ignore them."))));
  m.footer.append(h("span", { class: "spacer" }), button("Close", () => m.close(), "default"));
  m.open();
}

function openAbout(): void {
  messageBox("About PDF Combiner", [
    h("p", null, h("b", null, "PDF Combiner"), " – merge PDF files in your browser."),
    h("p", null, "Written in TypeScript. PDF assembly is done locally with pdf-lib; folder access uses the File System Access API where available."),
  ]);
}
