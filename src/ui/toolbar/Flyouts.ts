// Paletler (açılır pencereler): aynı anda tek palet açık; dışarıya dokunmak kapatır. Çubuktaki palet düğmenin
// üstünde sabit konumda, ☰ menüsündeki palet satırın altında yerinde açılır.

export interface Flyout {
    button: HTMLButtonElement;
    panel: HTMLDivElement;
}

/** Paletlerin menüden beklediği: palet menüdeyse menünün açık olması gerekir, çubuktaki palet menüyü kapatır. */
export interface FlyoutMenuHost {
    contains(node: Node): boolean;
    isOpen(): boolean;
    setOpen(open: boolean): void;
}

export class Flyouts {

    private readonly items: Flyout[] = [];
    private menu: FlyoutMenuHost | null = null;

    /** Araç çubuğunun büyütmesi (tahtada 1,2); sabit konumlu palet ölçüleri ona bölünür. */
    private readonly zoom: () => number;

    constructor(zoom: () => number) {

        this.zoom = zoom;

        document.addEventListener("pointerdown", (event) => {
            const target = event.target;

            if (!(target instanceof Node)) {
                return;
            }

            if (!this.items.some(({ button, panel }) => button.contains(target) || panel.contains(target))) {
                this.closeAll();
            }
        });

    }

    public attachMenu(menu: FlyoutMenuHost): void {

        this.menu = menu;

    }

    public add(button: HTMLButtonElement, panel: HTMLDivElement): void {

        button.setAttribute("aria-expanded", "false");
        this.items.push({ button, panel });

    }

    public all(): readonly Flyout[] {

        return this.items;

    }

    public anyOpen(): boolean {

        return this.items.some((flyout) => !flyout.panel.hidden);

    }

    public anyOpenIn(container: Node): boolean {

        return this.items.some((flyout) => !flyout.panel.hidden && container.contains(flyout.panel));

    }

    public closeAll(): void {

        for (const flyout of this.items) {
            this.close(flyout.button, flyout.panel);
        }

    }

    public closeIn(container: Node): void {

        for (const flyout of this.items) {
            if (container.contains(flyout.panel)) {
                this.close(flyout.button, flyout.panel);
            }
        }

    }

    public close(button: HTMLButtonElement, panel: HTMLDivElement): void {

        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");

    }

    public toggle(button: HTMLButtonElement, panel: HTMLDivElement): void {

        const shouldOpen = panel.hidden;
        const inMenu = this.menu?.contains(button) ?? false;

        // Aynı anda tek pencere: çubuktaki palet menüyü kapatır; menüdeki düğme menüyü açar.
        if (inMenu && this.menu !== null && !this.menu.isOpen()) {
            this.menu.setOpen(true);
        } else if (!inMenu) {
            this.menu?.setOpen(false);
        }

        this.closeAll();

        if (shouldOpen) {
            this.place(button, panel);
        }

    }

    /** Pencere boyutu değişince açık paletler düğmelerine göre yeniden yerleşir. */
    public placeOpen(): void {

        for (const flyout of this.items) {
            if (!flyout.panel.hidden) {
                this.place(flyout.button, flyout.panel);
            }
        }

    }

    private place(button: HTMLButtonElement, panel: HTMLDivElement): void {

        panel.hidden = false;
        button.setAttribute("aria-expanded", "true");

        if (this.menu?.contains(button)) {
            panel.style.left = panel.style.top = panel.style.transform = "";
            return;
        }

        const buttonBounds = button.getBoundingClientRect();
        // Palet, zoom'lu araç çubuğunun içinde sabit konumlu: tarayıcı offset'leri ölçeklenmemiş uzayda
        // yorumlayıp öyle çiziyor, o yüzden ölçümler zoom'a bölünerek veriliyor.
        const zoom = this.zoom();
        panel.style.transform = "none";
        // Genişlik palet sola yaslıyken ölçülür (sağ kenara yakın palet daralıp satır atlamasın).
        panel.style.left = "8px";
        const maxLeft = Math.max(8, window.innerWidth - panel.offsetWidth - 8);
        panel.style.left = `${Math.min(Math.max(8, buttonBounds.left / zoom), maxLeft)}px`;
        panel.style.top = `${Math.max(8 / zoom, buttonBounds.top / zoom - panel.offsetHeight - 16 / zoom)}px`;

    }

}
