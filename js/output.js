"use strict";
async function fileExists(dir, name) {
    try {
        await dir.getFileHandle(name);
        return true;
    }
    catch {
        return false;
    }
}
async function uniqueName(dir, name) {
    if (!(await fileExists(dir, name)))
        return name;
    const base = baseName(name);
    const ext = name.slice(base.length);
    for (let n = 1; n < 10000; n++) {
        const cand = `${base} (${n})${ext}`;
        if (!(await fileExists(dir, cand)))
            return cand;
    }
    return `${base}-${Date.now()}${ext}`;
}
async function subDir(root, rel) {
    let dir = root;
    for (const part of rel.split("/").filter(Boolean)) {
        dir = await dir.getDirectoryHandle(sanitizeFileName(part) || "_", { create: true });
    }
    return dir;
}
async function writeToDir(dir, name, bytes) {
    const finalName = await uniqueName(dir, name);
    const fh = await dir.getFileHandle(finalName, { create: true });
    const w = await fh.createWritable();
    await w.write(bytes);
    await w.close();
    return finalName;
}
/**
 * Must be called straight from a click handler (needs user activation) so the browser
 * can show the "allow editing" prompt for source folders.
 */
async function preparePermissions(items, s) {
    if (s.destination === "custom") {
        if (!s.customDir)
            return "Pick an output folder first (Step 3 ▸ Pick Custom Folder).";
        if (!(await ensureWritable(s.customDir)))
            return "Write access to the output folder was denied.";
    }
    else if (s.destination === "source") {
        const roots = new Set();
        for (const it of items)
            if (it.rootDir)
                roots.add(it.rootDir);
        for (const r of roots) {
            if (!(await ensureWritable(r)))
                return "Write access to the source folder was denied.";
        }
    }
    return null;
}
/** Saves the generated files according to the Step 3 settings. Returns human readable log lines. */
async function deliverFiles(files, srcItems, s) {
    const log = [];
    const toDownload = [];
    if (s.destination === "custom" && s.customDir) {
        for (const f of files) {
            const rel = s.mode === "perDoc" && s.useSourceTree && f.item ? f.item.relPath : "";
            const dir = rel ? await subDir(s.customDir, rel) : s.customDir;
            const saved = await writeToDir(dir, f.name, f.bytes);
            log.push(`Saved ${(rel ? rel + "/" : "") + saved} → ${s.customDirName || "output folder"}`);
        }
    }
    else if (s.destination === "source") {
        for (const f of files) {
            const dir = s.mode === "perDoc" ? (f.item ? f.item.parentDir : null) : (srcItems.find((i) => i.parentDir)?.parentDir ?? null);
            if (dir) {
                const saved = await writeToDir(dir, f.name, f.bytes);
                log.push(`Saved ${saved} → source folder "${dir.name}"`);
            }
            else {
                toDownload.push(f);
            }
        }
        if (toDownload.length) {
            log.push("Some sources were added with “Add Files” (the browser does not expose their folder) – those results are downloaded instead.");
        }
    }
    else {
        toDownload.push(...files);
    }
    if (toDownload.length === 1) {
        downloadBlob(toDownload[0].name, new Blob([toDownload[0].bytes], { type: "application/pdf" }));
        log.push(`Downloaded ${toDownload[0].name}`);
    }
    else if (toDownload.length > 1) {
        const zip = new JSZip();
        const used = new Set();
        for (const f of toDownload) {
            let name = f.name, n = 1;
            while (used.has(name.toLowerCase()))
                name = `${baseName(f.name)} (${n++}).pdf`;
            used.add(name.toLowerCase());
            zip.file(name, f.bytes);
        }
        const blob = await zip.generateAsync({ type: "blob" });
        downloadBlob("PDF Combiner output.zip", blob);
        log.push(`Downloaded ${toDownload.length} PDFs in “PDF Combiner output.zip”`);
    }
    return log;
}
