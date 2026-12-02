"use strict";
/** Tiny hyperscript helper. */
function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
        for (const k of Object.keys(attrs)) {
            const v = attrs[k];
            if (v === undefined || v === null || v === false)
                continue;
            if (k === "class")
                el.className = v;
            else if (k === "html")
                el.innerHTML = v;
            else if (k === "style" && typeof v === "object")
                Object.assign(el.style, v);
            else if (k.startsWith("on") && typeof v === "function")
                el.addEventListener(k.slice(2).toLowerCase(), v);
            else if (k in el)
                el[k] = v;
            else
                el.setAttribute(k, v === true ? "" : String(v));
        }
    }
    for (const c of children) {
        if (c === null || c === undefined || c === false)
            continue;
        el.append(typeof c === "object" ? c : String(c));
    }
    return el;
}
let uidCounter = 0;
function uid() {
    uidCounter++;
    return "f" + Date.now().toString(36) + uidCounter.toString(36);
}
function fmtSize(bytes) {
    if (bytes < 1024)
        return bytes + " B";
    if (bytes < 1024 * 1024)
        return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + " KB";
    if (bytes < 1024 * 1024 * 1024)
        return (bytes / 1024 / 1024).toFixed(1) + " MB";
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + " GB";
}
function fmtDate(ms) {
    if (!ms)
        return "";
    return new Date(ms).toLocaleString(undefined, {
        year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit",
    });
}
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
function naturalCompare(a, b) {
    return collator.compare(a, b);
}
function baseName(fileName) {
    return fileName.replace(/\.[^.\\/]+$/, "");
}
function sanitizeFileName(name) {
    return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/^\.+/, "").trim();
}
let toastTimer;
function toast(message, kind = "info") {
    let t = document.getElementById("toast");
    if (!t) {
        t = h("div", { id: "toast", role: "status" });
        document.body.appendChild(t);
    }
    t.textContent = message;
    t.className = "show " + kind;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { t.className = ""; }, kind === "error" ? 6000 : 3200);
}
function downloadBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: name, style: { display: "none" } });
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function tick() {
    return new Promise((r) => setTimeout(r, 0));
}
