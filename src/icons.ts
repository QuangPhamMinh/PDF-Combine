// Inline SVG icons (no external assets).
function svg(size: number, viewBox: string, inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}" aria-hidden="true">${inner}</svg>`;
}

function starPts(cx: number, cy: number, R: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push((cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1));
  }
  return pts.join(" ");
}

function gearInner(cx: number, cy: number, r: number, teeth: number, fill: string): string {
  let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  for (let i = 0; i < teeth; i++) {
    const ang = (i * 360) / teeth;
    s += `<rect x="${cx - r * 0.23}" y="${cy - r * 1.3}" width="${r * 0.46}" height="${r * 0.55}" rx="1.2" fill="${fill}" transform="rotate(${ang} ${cx} ${cy})"/>`;
  }
  s += `<circle cx="${cx}" cy="${cy}" r="${r * 0.42}" fill="#fff"/>`;
  return s;
}

const plusGreen = (cx: number, cy: number, s: number) =>
  `<path d="M${cx - s} ${cy} H${cx + s} M${cx} ${cy - s} V${cy + s}" stroke="#6aa820" stroke-width="${s * 0.62}" stroke-linecap="round" fill="none"/>`;

const pagePath = (x: number, y: number, w: number, h2: number, fold: number) =>
  `M${x} ${y} H${x + w - fold} L${x + w} ${y + fold} V${y + h2} H${x} Z`;

const Icons = {
  /** Big circle icons (96 viewBox) */
  wizardBig: (size = 72) =>
    svg(size, "0 0 96 96",
      gearInner(36, 38, 17, 8, "#2f86d6") +
      `<polygon points="${starPts(68, 62, 21, 9)}" fill="#f4a21c" stroke="#d98200" stroke-width="1" stroke-linejoin="round"/>` +
      `<polygon points="${starPts(66, 22, 12, 5.2)}" fill="#f4a21c" stroke="#d98200" stroke-width="1" stroke-linejoin="round"/>` +
      `<polygon points="${starPts(30, 78, 11, 4.8)}" fill="#f4a21c" stroke="#d98200" stroke-width="1" stroke-linejoin="round"/>`),

  addFilesBig: (size = 72) =>
    svg(size, "0 0 96 96",
      `<path d="${pagePath(20, 12, 40, 54, 10)}" fill="#fff" stroke="#555" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="${pagePath(32, 24, 40, 56, 11)}" fill="#fff" stroke="#222" stroke-width="2.6" stroke-linejoin="round"/>` +
      `<path d="M61 24 V35 H72" fill="none" stroke="#222" stroke-width="2.4" stroke-linejoin="round"/>` +
      `<path d="M40 48 H62 M40 56 H62 M40 64 H54" stroke="#bbb" stroke-width="2.2" stroke-linecap="round"/>` +
      plusGreen(72, 74, 9)),

  dragDropBig: (size = 72) =>
    svg(size, "0 0 96 96",
      // stapler body
      `<path d="M8 40 Q8 30 20 27 L44 20 Q52 18 52 26 V32 Q52 37 46 39 L18 48 Q8 51 8 40Z" fill="#2f86d6"/>` +
      `<path d="M10 36 Q10 31 20 29 L44 22 Q49 21 50 25 L22 34 Q12 37 10 36Z" fill="#7fbcf0"/>` +
      `<path d="M6 52 L48 40 Q54 39 54 45 Q54 49 49 51 L18 60 Q8 62 6 52Z" fill="#1f66ad"/>` +
      // page
      `<path d="${pagePath(40, 32, 38, 52, 10)}" fill="#fff" stroke="#555" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M68 32 V42 H78" fill="none" stroke="#555" stroke-width="2.2" stroke-linejoin="round"/>` +
      // cursor
      `<path d="M58 52 L58 76 L64 70.5 L68.5 80 L72.5 78 L68 68.5 L76 68 Z" fill="#fff" stroke="#111" stroke-width="2.2" stroke-linejoin="round"/>` +
      plusGreen(82, 78, 6)),

  /** Toolbar icons (16 viewBox) */
  tbNew: () => svg(16, "0 0 16 16", `<path d="M3 1.5 H9.5 L13 5 V14.5 H3 Z" fill="#fff" stroke="#6b6b6b"/><path d="M9.5 1.5 V5 H13" fill="none" stroke="#6b6b6b"/>`),
  tbOpen: () => svg(16, "0 0 16 16", `<path d="M1.5 4 H6 L7.5 5.5 H14 V13 H1.5 Z" fill="#e8b24a" stroke="#a97a1c"/><path d="M1.5 13 L3.5 7.5 H15 L13 13 Z" fill="#f5cd73" stroke="#a97a1c" stroke-linejoin="round"/>`),
  tbSave: () => svg(16, "0 0 16 16", `<path d="M2 2 H12 L14 4 V14 H2 Z" fill="#5b7fa8" stroke="#34506f"/><rect x="4.5" y="2.5" width="6" height="4" fill="#e9eef5"/><rect x="4" y="9" width="8" height="5" fill="#fff" stroke="#34506f" stroke-width=".6"/>`),
  tbWizard: () => svg(16, "0 0 96 96",
      gearInner(36, 38, 22, 8, "#2f86d6") +
      `<polygon points="${starPts(68, 66, 26, 11)}" fill="#f4a21c" stroke="#d98200" stroke-width="2"/>`),
  tbAdd: () => svg(16, "0 0 16 16", plusGreen(8, 8, 5.2)),
  tbDelete: () => svg(16, "0 0 16 16", `<path d="M4 4 L12 12 M12 4 L4 12" stroke="#7a7a7a" stroke-width="1.9" stroke-linecap="round"/>`),
  tbFolder: () => Icons.tbOpen(),

  /** Side (reorder) icons */
  sideTop: () => svg(16, "0 0 16 16", `<path d="M3 7 L8 2.5 L13 7 M3 12 L8 7.5 L13 12" fill="none" stroke="#3a6ea5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  sideUp: () => svg(16, "0 0 16 16", `<path d="M3.5 10.5 L8 5 L12.5 10.5 Z" fill="#555"/>`),
  sideDown: () => svg(16, "0 0 16 16", `<path d="M3.5 5.5 L8 11 L12.5 5.5 Z" fill="#555"/>`),
  sideX: () => svg(16, "0 0 16 16", `<path d="M4 4 L12 12 M12 4 L4 12" stroke="#555" stroke-width="2" stroke-linecap="round"/>`),
  warn: () => svg(14, "0 0 16 16", `<path d="M8 1.8 L15 14 H1 Z" fill="#f2b01e" stroke="#a87100" stroke-linejoin="round"/><path d="M8 6 V10 M8 11.6 V12.4" stroke="#222" stroke-width="1.6" stroke-linecap="round"/>`),
  pdf: () => svg(14, "0 0 16 16", `<path d="${pagePath(3, 1.5, 10, 13, 3.5)}" fill="#fff" stroke="#c0392b"/><rect x="4.5" y="8" width="7" height="4" fill="#c0392b"/>`),
  appIcon: () => svg(16, "0 0 16 16", `<path d="M2 6 L11 3.5 Q13 3 13 4.6 V6 Q13 7 12 7.4 L3.5 10 Q1.5 10.6 2 8.6Z" fill="#2f86d6"/><path d="M2 11 L12 8.2 V10.2 L3.5 13 Q2 13.3 2 11Z" fill="#1f66ad"/>`),
};
