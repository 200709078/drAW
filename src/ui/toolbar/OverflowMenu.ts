import { ABOUT_ICON, openAboutDialog } from "../AboutDialog";
import type { FlyoutMenuHost, Flyouts } from "./Flyouts";

// Taşma menüsü (☰ / ✕): çubuğa sığmayan düğmeler buraya geçer; menü çubuğun sağ ucundan yukarı açılır.
// Paletli düğmelerin paleti menüde yerinde, satırın altında açılır. Kapalıyken ☰ "Menüyü Aç", açıkken ✕
// "Menüyü Kapat" (ailenin ortak araç çubuğu stili, 2026-12-13). Hakkında hep menünün son satırıdır.

const MENU_LABEL = "Menüyü Aç";
const CLOSE_LABEL = "Menüyü Kapat";
const MENU_ICON = '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>';
const CLOSE_ICON = '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>';

/** Menüye geçebilen bir çubuk öğesi; etiket menü açılırken okunur (ör. klasör düğmesinin o anki adı). */
export interface OverflowEntry {
    item: HTMLElement;
    label: () => string;
}

export class OverflowMenu implements FlyoutMenuHost {

    public readonly button: HTMLButtonElement;
    public readonly element: HTMLDivElement;
    private readonly icon: SVGSVGElement;
    private readonly rows = new Map<HTMLElement, { row: HTMLDivElement; text: HTMLSpanElement; label: () => string }>();
    private readonly aboutRow: HTMLDivElement;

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

        // Hakkında: ☰ menüsünün hep en sonunda (telefon; PC'de ve tahtada çizimler panelinin başlığında).
        const aboutButton = document.createElement("button");
        aboutButton.type = "button";
        aboutButton.className = "sidebar__tool sidebar__about";
        aboutButton.title = "Hakkında";
        aboutButton.setAttribute("aria-label", "Hakkında");
        aboutButton.innerHTML = ABOUT_ICON;
        aboutButton.addEventListener("click", () => openAboutDialog());
        this.aboutRow = document.createElement("div");
        this.aboutRow.className = "sidebar__menu-item sidebar__menu-item--about";
        const aboutText = document.createElement("span");
        aboutText.className = "sidebar__menu-label";
        aboutText.setAttribute("aria-hidden", "true");
        aboutText.textContent = "Hakkında";
        aboutText.addEventListener("click", () => aboutButton.click());
        this.aboutRow.append(aboutButton, aboutText);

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
                text.textContent = label();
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

    /** Çubuktan çıkarılan öğeleri çubuktaki sırasıyla menüye koyar; Hakkında en sonda. */
    public fill(order: readonly HTMLElement[], overflowed: ReadonlySet<HTMLElement>): void {

        this.element.replaceChildren();

        for (const item of order) {
            const entry = this.rows.get(item);

            if (entry !== undefined && overflowed.has(item)) {
                entry.row.prepend(item);
                this.element.append(entry.row);
            }
        }

        this.element.append(this.aboutRow);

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
