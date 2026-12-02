/** Windows-style modal window with title bar. */
class Modal {
  static stack: Modal[] = [];
  overlay: HTMLElement;
  win: HTMLElement;
  body: HTMLElement;
  footer: HTMLElement;
  /** Called by Esc / the close button. Defaults to close(). */
  onRequestClose: () => void = () => this.close();
  private prevFocus: Element | null;

  constructor(title: string, opts: { width?: number; className?: string } = {}) {
    this.prevFocus = document.activeElement;
    this.body = h("div", { class: "modal-body" });
    this.footer = h("div", { class: "modal-footer" });
    const closeBtn = h("button", { class: "tb-close", title: "Close", type: "button", onclick: () => this.onRequestClose() }, "✕");
    this.win = h("div", { class: "modal-win " + (opts.className || ""), role: "dialog", "aria-modal": "true", style: { width: (opts.width || 520) + "px" } },
      h("div", { class: "modal-title" }, h("span", { class: "modal-icon", html: Icons.appIcon() }), h("span", { class: "modal-title-text" }, title), closeBtn),
      this.body, this.footer);
    this.overlay = h("div", { class: "modal-overlay" }, this.win);
  }

  open(): this {
    document.body.appendChild(this.overlay);
    Modal.stack.push(this);
    const first = this.body.querySelector<HTMLElement>("input:not([disabled]), button:not([disabled])");
    (first || this.win).focus?.();
    return this;
  }

  close(): void {
    const i = Modal.stack.indexOf(this);
    if (i >= 0) Modal.stack.splice(i, 1);
    this.overlay.remove();
    if (this.prevFocus instanceof HTMLElement) this.prevFocus.focus();
  }

  static get isOpen(): boolean { return Modal.stack.length > 0; }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && Modal.stack.length) {
    e.preventDefault();
    Modal.stack[Modal.stack.length - 1].onRequestClose();
  }
});

function button(label: string, onclick: () => void, cls = ""): HTMLButtonElement {
  return h("button", { type: "button", class: "btn " + cls, onclick }, label);
}

function messageBox(title: string, lines: (string | Node)[], okLabel = "OK"): Modal {
  const m = new Modal(title, { width: 440 });
  m.body.append(h("div", { class: "msg" }, ...lines.map((l) => (typeof l === "string" ? h("p", null, l) : l))));
  m.footer.append(h("span", { class: "spacer" }), button(okLabel, () => m.close(), "default"));
  return m.open();
}

class ProgressDialog {
  cancelled = false;
  private modal: Modal;
  private bar: HTMLElement;
  private status: HTMLElement;
  private logEl: HTMLElement;
  private btn: HTMLButtonElement;
  private finished = false;

  constructor(title: string) {
    this.modal = new Modal(title, { width: 480 });
    this.status = h("div", { class: "prog-status" }, "Preparing…");
    this.bar = h("div", { class: "prog-bar-fill" });
    this.logEl = h("div", { class: "prog-log" });
    this.btn = button("Cancel", () => this.requestClose());
    this.modal.body.append(this.status, h("div", { class: "prog-bar" }, this.bar), this.logEl);
    this.modal.footer.append(h("span", { class: "spacer" }), this.btn);
    this.modal.onRequestClose = () => this.requestClose();
    this.modal.open();
  }

  private requestClose(): void {
    if (this.finished) this.modal.close();
    else { this.cancelled = true; this.btn.disabled = true; this.status.textContent = "Cancelling…"; }
  }

  set(fraction: number, text: string): void {
    this.bar.style.width = Math.max(0, Math.min(1, fraction)) * 100 + "%";
    this.status.textContent = text;
  }

  log(line: string, cls = ""): void {
    this.logEl.append(h("div", { class: cls }, line));
    this.logEl.scrollTop = this.logEl.scrollHeight;
  }

  done(text: string, ok: boolean): void {
    this.finished = true;
    this.status.textContent = text;
    this.status.className = "prog-status " + (ok ? "ok" : "err");
    if (ok) this.bar.style.width = "100%";
    this.btn.textContent = "Close";
    this.btn.disabled = false;
    this.btn.classList.add("default");
    this.btn.focus();
  }
}
