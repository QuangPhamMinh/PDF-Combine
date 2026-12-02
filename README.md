# PDF Combiner

Browser-based PDF combiner written in TypeScript, with a Stapler-style UI
(Start Wizard · Add Files · Drag & Drop · 3-step Wizard dialog).
All processing happens locally in the browser – nothing is uploaded.

## Run
Open `index.html` (double-click) – the compiled JS and libraries (pdf-lib, JSZip) are already in `js/`.
For folder access use Edge/Chrome; a local server is optional: `npx http-server . -p 8080`.

## Build (after editing `src/*.ts`)
```
npm install      # typescript, pdf-lib (types), jszip (types)
npm run build    # = tsc -p .   → js/*.js
```
`js/vendor/pdf-lib.min.js` and `js/vendor/jszip.min.js` are loaded as globals via `<script>`.

## Source layout (`src/`)
| File | Purpose |
|---|---|
| types.ts | shared interfaces (PdfItem, Settings, Candidate …) |
| util.ts | DOM helper `h()`, formatting, toast, download helper |
| icons.ts | inline SVG icons (big circle icons, toolbar, side bar) |
| store.ts | `ItemStore` (list, reorder, sort, probing) + persisted `Settings` |
| fsio.ts | Add Files / Add Folder / drop handling, File System Access API |
| pdf.ts | `probePdf` (pages, producer) and `buildPdf` (merge + bookmarks + metadata) |
| output.ts | writes results: download / ZIP / source folder / custom folder |
| modal.ts | Windows-style dialog, message box, progress dialog |
| listpanel.ts | file list with side bar, multi-select, drag reorder, header sort |
| menu.ts | File / Edit / Run / Help menu bar |
| dialogs.ts | Wizard (3 steps), Configure, Options, Advanced, Help, About |
| app.ts | main window, toolbar, shortcuts, `run()` |

## Features
* Start Wizard / Add Files / Drag & Drop (files **and** folders), main list + wizard list
* Reorder: top / up / down buttons, drag rows, Alt+↑/↓, click headers to sort; Delete removes
* Columns: Filename, Pages, Path, Application (PDF producer), Last Modified, Size
* Output: **One Output File** (name + `pdf`) or **One Output File Per Document**
* Destination: download (ZIP when several) · source folder · custom folder (+ keep folder tree)
* Options: bookmark per file, start each file on odd page, skip unreadable, include subfolders
* Advanced: title / author / subject / keywords, object-stream compression
* Password-protected or damaged PDFs are flagged in red
* Settings are remembered (localStorage) and can be saved/loaded as JSON (toolbar Open/Save)

## Notes
* Browsers cannot reveal real disk paths, so *Path* shows the folder relative to the one you picked.
* "Use source file folder" works for folders added by Add Folder / drop folder (Chromium asks for write permission).
