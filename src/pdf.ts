function isEncryptedError(e: any): boolean {
  // pdf-lib's UMD build targets ES5, so `instanceof` is unreliable for its Error subclasses.
  return e instanceof PDFLib.EncryptedPDFError || /encrypted/i.test(String((e && e.message) || ""));
}

/** Reads page count + producing application so the list can show them. */
async function probePdf(item: PdfItem): Promise<void> {
  try {
    const buf = await item.file.arrayBuffer();
    const doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
    item.pages = doc.getPageCount();
    const app = (doc.getProducer() || doc.getCreator() || "").trim();
    item.application = (app || "PDF Document").slice(0, 64);
    item.status = "ok";
    item.error = "";
  } catch (e: any) {
    if (isEncryptedError(e)) {
      item.status = "encrypted";
      item.error = "Password-protected PDF – not supported";
      item.application = "Encrypted";
    } else {
      item.status = "error";
      item.error = String((e && e.message) || e);
      item.application = "Unreadable";
    }
  }
}

interface BuildResult {
  bytes: Uint8Array;
  used: PdfItem[];
  skipped: { item: PdfItem; reason: string }[];
  pages: number;
}

class CancelledError extends Error {
  constructor() { super("Cancelled"); }
}

/** Adds a flat outline (one bookmark per source file). */
function addOutline(doc: import("pdf-lib").PDFDocument, entries: { title: string; pageIndex: number }[]): void {
  if (!entries.length) return;
  const { PDFName, PDFHexString } = PDFLib;
  const ctx = doc.context;
  const pages = doc.getPages();
  const outlineRef = ctx.nextRef();
  const refs = entries.map(() => ctx.nextRef());
  entries.forEach((e, i) => {
    const dict: any = {
      Title: PDFHexString.fromText(e.title),
      Parent: outlineRef,
      Dest: [pages[e.pageIndex].ref, PDFName.of("Fit")],
    };
    if (i > 0) dict.Prev = refs[i - 1];
    if (i < entries.length - 1) dict.Next = refs[i + 1];
    ctx.assign(refs[i], ctx.obj(dict));
  });
  ctx.assign(outlineRef, ctx.obj({ Type: "Outlines", First: refs[0], Last: refs[refs.length - 1], Count: entries.length }));
  doc.catalog.set(PDFName.of("Outlines"), outlineRef);
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
}

/** Combines the given files (in order) into one PDF. */
async function buildPdf(
  items: PdfItem[],
  s: Settings,
  progress: (index: number, item: PdfItem) => void,
  isCancelled: () => boolean,
): Promise<BuildResult> {
  const out = await PDFLib.PDFDocument.create();
  const used: PdfItem[] = [];
  const skipped: { item: PdfItem; reason: string }[] = [];
  const marks: { title: string; pageIndex: number }[] = [];

  for (let i = 0; i < items.length; i++) {
    if (isCancelled()) throw new CancelledError();
    const it = items[i];
    progress(i, it);
    await tick();
    try {
      const src = await PDFLib.PDFDocument.load(await it.file.arrayBuffer(), { updateMetadata: false });
      if (s.startOddPage && used.length && out.getPageCount() % 2 === 1) {
        const last = out.getPage(out.getPageCount() - 1);
        out.addPage([last.getWidth(), last.getHeight()]);
      }
      const start = out.getPageCount();
      const copied = await out.copyPages(src, src.getPageIndices());
      copied.forEach((p) => out.addPage(p));
      marks.push({ title: baseName(it.name), pageIndex: start });
      used.push(it);
    } catch (e: any) {
      const enc = isEncryptedError(e);
      const reason = enc ? "password-protected PDFs are not supported" : String((e && e.message) || e);
      if (s.skipUnreadable) skipped.push({ item: it, reason });
      else throw new Error(`${it.name}: ${reason}. Remove it from the list or enable “Skip files that cannot be read” in Options.`);
    }
  }
  if (!used.length) throw new Error("None of the selected files could be read.");

  if (s.bookmarks && used.length > 1) addOutline(out, marks);

  out.setProducer("PDF Combiner (pdf-lib)");
  out.setCreator("PDF Combiner");
  out.setCreationDate(new Date());
  out.setModificationDate(new Date());
  if (s.title.trim()) out.setTitle(s.title.trim());
  if (s.author.trim()) out.setAuthor(s.author.trim());
  if (s.subject.trim()) out.setSubject(s.subject.trim());
  if (s.keywords.trim()) out.setKeywords(s.keywords.split(/[,;]/).map((k) => k.trim()).filter(Boolean));

  const bytes = await out.save({ useObjectStreams: s.objectStreams });
  return { bytes, used, skipped, pages: out.getPageCount() };
}
