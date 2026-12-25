import type { FlyoutMenuHost, Flyouts } from "./Flyouts";

// Taşma menüsü (☰ / ✕): çubuğa sığmayan düğmeler buraya geçer; menü çubuğun sağ ucundan yukarı açılır.
// Paletli düğmelerin paleti menüde yerinde, satırın altında açılır. Kapalıyken ☰ "Menüyü Aç", açıkken ✕
// "Menüyü Kapat" (ailenin ortak araç çubuğu stili, 2026-12-13). Hakkında çubuğun en sağındaki düğmedir ve menüye
// ilk o geçer (kullanıcı isteği, 2026-12-25); çubuktaki sırası gereği menüde en sonda durur.

const MENU_LABEL = "Menüyü Aç";
const CLOSE_LABEL = "Menüyü Kapat";
const MENU_ICON = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
const CLOSE_ICON = '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>';

/** Menüye geçebilen bir çubuk öğesi; etiket menü açılırken okunur (ör. klasör düğmesinin o anki adı). */
export interface OverflowEntry {
    item: HTMLElement;
    /** Satır yazısı; yoksa öğe kendi yazılarını taşır (yakınlaştırma üçlüsü). */
    label?: () => string;
}

export class OverflowMenu implements FlyoutMenuHost {

    public readonly button: HTMLButtonElement;
    public readonly element: HTMLDivElement;
    private readonly icon: SVGSVGElement;
    private readonly rows = new Map<HTMLElement, { row: HTMLDivElement; text?: HTMLSpanElement; label?: () => string }>();

    private readonly flyouts: Flyouts;
    private readonly sidebar: HTMLElement;
    private readonly zoom: () => number;

    constructor(
        entries: readonly OverflowEntry[],
        flyouts: Flyouts,
        sidebar: HTMLElement,
        zoom: () => number
    ) {

        this.flyouts = flyouts;
        this.sidebar = sidebar;
        this.zoom = zoom;

        this.button = document.createElement("button");
        this.button.type = "button";
        this.button.className = "sidebar__tool sidebar__menu-button";
        this.button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" aria-hidden="true"></svg>';
        this.button.hidden = true;
        this.icon = this.button.querySelector("svg") as SVGSVGElement;

        this.element = document.createElement("div");
        this.element.id = "toolbar-menu";
        this.element.className = "sidebar__menu";
        this.element.hidden = true;
        this.element.setAttribute("role", "group");
        this.element.setAttribute("aria-label", "Menü");
        this.button.setAttribute("aria-controls", this.element.id);

        for (const { item, label } of entries) {
            const row = document.createElement("div");
            row.className = "sidebar__menu-item";

            if (label === undefined) {
                this.rows.set(item, { row });
                continue;
            }

            const text = document.createElement("span");
            text.className = "sidebar__menu-label";
            text.setAttribute("aria-hidden", "true");
            // Etikete dokunmak düğmeye dokunmakla aynıdır.
            text.addEventListener("click", () => {
                const trigger = item instanceof HTMLButtonElement ? item : item.querySelector("button");
                trigger?.click();
            });
            row.append(text);
            this.rows.set(item, { row, text, label });
        }

        this.setOpen(false);
        flyouts.attachMenu(this);

        this.button.addEventListener("click", () => this.setOpen(!this.isOpen()));
        // Düğmenin kendi işi çalıştıktan sonra buraya ulaşır: menüde palet açılmadıysa iş seçilmiştir.
        this.element.addEventListener("click", (event) => {
            if (!(event.target instanceof Element) || event.target.closest("button") === null) {
                return;
            }

            if (!this.flyouts.anyOpenIn(this.element)) {
                this.setOpen(false);
            }
        });
        // Yakalama aşamasında: tuval basışları belgeye ulaşmadan durdurulabilir.
        document.addEventListener("pointerdown", (event) => {
            const target = event.target;

            if (this.isOpen() && target instanceof Node && !this.element.contains(target) && !this.button.contains(target)) {
                this.setOpen(false);
            }
        }, true);

    }

    public isOpen(): boolean {

        return !this.element.hidden;

    }

    public contains(node: Node): boolean {

        return this.element.contains(node);

    }

    public setOpen(open: boolean): void {

        if (open) {
            this.flyouts.closeAll();

            for (const { text, label } of this.rows.values()) {
                if (text !== undefined && label !== undefined) {
                    text.textContent = label();
                }
            }
        } else {
            this.flyouts.closeIn(this.element);
        }

        this.element.hidden = !open;
        const label = open ? CLOSE_LABEL : MENU_LABEL;
        this.button.title = label;
        this.button.setAttribute("aria-label", label);
        this.button.setAttribute("aria-expanded", String(open));
        this.icon.innerHTML = open ? CLOSE_ICON : MENU_ICON;

        if (open) {
            this.place();
        }

    }

    /** Çubuktan çıkarılan öğeleri çubuktaki sırasıyla menüye koyar. */
    public fill(order: readonly HTMLElement[], overflowed: ReadonlySet<HTMLElement>): void {

        this.element.replaceChildren();

        for (const item of order) {
            const entry = this.rows.get(item);

            if (entry !== undefined && overflowed.has(item)) {
                entry.row.prepend(item);
                this.element.append(entry.row);
            }
        }

    }

    private place(): void {

        // Menü çubuğun içinde (tahtada aynı büyütmeyle); ölçüler büyütmeye bölünür.
        const zoom = this.zoom();
        const bounds = this.sidebar.getBoundingClientRect();
        const titlebarHeight = document.body.classList.contains("has-custom-titlebar") ? 36 : 0;
        this.element.style.maxHeight = `${Math.max(120, bounds.top - titlebarHeight - 16) / zoom}px`;
        this.element.style.maxWidth = `${Math.max(160, bounds.right - 8) / zoom}px`;

    }

}
