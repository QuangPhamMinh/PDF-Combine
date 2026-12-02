"use strict";
class MenuBar {
    constructor(menus) {
        this.menus = menus;
        this.openIdx = -1;
        this.tops = [];
        this.drops = [];
        this.el = h("div", { class: "menubar", role: "menubar" });
        menus.forEach((m, i) => {
            const top = h("button", { type: "button", class: "menu-top", onclick: (e) => { e.stopPropagation(); this.toggle(i); } }, m.label);
            top.addEventListener("mouseenter", () => { if (this.openIdx >= 0 && this.openIdx !== i)
                this.show(i); });
            const drop = h("div", { class: "menu-drop", role: "menu" });
            const wrap = h("div", { class: "menu-wrap" }, top, drop);
            this.tops.push(top);
            this.drops.push(drop);
            this.el.append(wrap);
        });
        document.addEventListener("click", () => this.hide());
        document.addEventListener("keydown", (e) => { if (e.key === "Escape")
            this.hide(); });
        window.addEventListener("blur", () => this.hide());
    }
    toggle(i) {
        if (this.openIdx === i)
            this.hide();
        else
            this.show(i);
    }
    show(i) {
        this.hide();
        this.openIdx = i;
        const drop = this.drops[i];
        drop.replaceChildren();
        for (const it of this.menus[i].items) {
            if (it.separator) {
                drop.append(h("div", { class: "menu-sep" }));
                continue;
            }
            const dis = it.disabled ? it.disabled() : false;
            drop.append(h("button", {
                type: "button", class: "menu-item", disabled: dis, role: "menuitem",
                onclick: (e) => { e.stopPropagation(); this.hide(); it.action?.(); },
            }, h("span", null, it.label || ""), h("span", { class: "sc" }, it.shortcut || "")));
        }
        drop.classList.add("show");
        this.tops[i].classList.add("active");
    }
    hide() {
        if (this.openIdx < 0)
            return;
        this.drops[this.openIdx].classList.remove("show");
        this.tops[this.openIdx].classList.remove("active");
        this.openIdx = -1;
    }
}
