import type { Flyouts } from "./Flyouts";
import type { OverflowEntry, OverflowMenu } from "./OverflowMenu";

// Çubuğun yerleşimi: her zaman altta ve yatay (tahtada da telefonda da; kullanıcı kararı 2026-11-10). Sığmayan
// düğmeler sırayla (önce az kullanılanlar) ☰ menüsüne geçer; sabit düğmeler bile sığmazsa çubuk yana kaydırılır
// (kaydırma çubuğu gizli, fare tekerleği kaydırır). drAW düğmesi yerinde kalır: çift dokunuş çubuğu ona doğru katlar,
// tek dokunuş açar. Yakınlaştırma düğmeleri çubukla çakışırsa çubuğun üstüne çıkar.

const DOUBLE_TAP_MS = 400;

export class ToolbarLayout {

    public readonly handle: HTMLButtonElement;
    private readonly zoomProbe: HTMLDivElement;
    private collapsed = false;
    private layout = { expanded: 0, folded: 0, left: 0, width: 0 };
    private layoutFrame = 0;
    private menu: OverflowMenu | null = null;

    private readonly sidebar: HTMLElement;
    private readonly toolbar: HTMLDivElement;
    private readonly order: readonly HTMLElement[];
    private readonly overflow: readonly OverflowEntry[];
    private readonly flyouts: Flyouts;

    constructor(
        sidebar: HTMLElement,
        toolbar: HTMLDivElement,
        order: readonly HTMLElement[],
        overflow: readonly OverflowEntry[],
        flyouts: Flyouts
    ) {

        this.sidebar = sidebar;
        this.toolbar = toolbar;
        this.order = order;
        this.overflow = overflow;
        this.flyouts = flyouts;

        this.handle = document.createElement("button");
        this.handle.type = "button";
        this.handle.className = "sidebar__handle";
        this.handle.append("dr");
        const brandAccent = document.createElement("span");
        brandAccent.className = "sidebar__brand-accent";
        brandAccent.textContent = "AW";
        this.handle.appendChild(brandAccent);
        this.handle.setAttribute("aria-expanded", "true");
        this.handle.setAttribute("aria-label", "Araç çubuğunu kapat");
        this.handle.title = "Çift tıkla: araç çubuğunu kapat";
        toolbar.appendChild(this.handle);

        // Açık çubuk çift tıklamayla/dokunuşla katlanır, katlı çubuk tek dokunuşla açılır. Dokunmatik tahtada
        // dblclick olayı güvenilir olmadığından tıklamalar süreyle sayılır.
        let lastHandleClick = -Infinity;
        this.handle.addEventListener("click", (event) => {
            if (this.collapsed) {
                // Açan dokunuş yeni bir çift dokunuşun ilki sayılmaz.
                lastHandleClick = -Infinity;
                this.setCollapsed(false);
                return;
            }

            // Klavyeyle (Enter/Boşluk) etkinleştirme doğrudan katlar.
            const now = event.timeStamp;
            if (event.detail === 0 || now - lastHandleClick <= DOUBLE_TAP_MS) {
                lastHandleClick = -Infinity;
                this.setCollapsed(true);
            } else {
                lastHandleClick = now;
            }
        });

        // Zoom'lu atanın içindeki sabit konumlu paletlerde tarayıcı offset'leri ölçeklenmemiş uzayda yorumlayıp
        // öyle çiziyor. Oran hesaplanmış stilden değil görsel ölçümden alınır (zoom üst elemanda olduğu için iç
        // elemanın computed değeri 1 döner).
        this.zoomProbe = document.createElement("div");
        this.zoomProbe.setAttribute("aria-hidden", "true");
        this.zoomProbe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:100px;height:0;padding:0;border:0;";
        toolbar.appendChild(this.zoomProbe);

    }

    /** Çubuğun büyütmesi (tahtada 1,2): ekran pikselini CSS pikseline çevirmek için. */
    public readonly zoom = (): number => {

        const measured = this.zoomProbe.getBoundingClientRect().width / 100;

        return Number.isFinite(measured) && measured > 0 ? measured : 1;

    };

    /** Menü, yerleşim kurulduktan sonra bağlanır (menü yerleşimin ölçeğini kullanır). */
    public start(menu: OverflowMenu, watched: readonly HTMLElement[]): void {

        this.menu = menu;
        this.toolbar.append(...this.order, menu.button);
        this.sidebar.append(this.toolbar, menu.element);
        document.body.appendChild(this.sidebar);

        new MutationObserver(() => this.updateZoomPlacement())
            .observe(document.body, { attributes: true, attributeFilter: ["class"] });
        this.update();

        window.addEventListener("resize", () => this.schedule());
        // Örn. klasör bağlantısı düğmesi sonradan görünüp gizlenebilir; çubuk yeniden sığdırılır.
        for (const element of watched) {
            new MutationObserver(() => this.schedule()).observe(element, { attributes: true, attributeFilter: ["hidden"] });
        }
        // Kaydırılan çubukta açık palet düğmesinden ayrılmasın.
        this.toolbar.addEventListener("scroll", () => this.flyouts.closeAll(), { passive: true });
        this.toolbar.addEventListener("wheel", (event) => {
            if (event.deltaX !== 0 || this.toolbar.scrollWidth <= this.toolbar.clientWidth) {
                return;
            }
            this.toolbar.scrollLeft += event.deltaY;
            event.preventDefault();
        }, { passive: false });

    }

    private schedule(): void {

        cancelAnimationFrame(this.layoutFrame);
        this.layoutFrame = requestAnimationFrame(() => {
            this.flyouts.closeAll();
            this.update();
        });

    }

    private setCollapsed(value: boolean): void {

        if (value === this.collapsed) {
            return;
        }

        this.collapsed = value;
        this.flyouts.closeAll();
        this.menu?.setOpen(false);
        this.toolbar.scrollTo({ left: 0, top: 0 });

        // Katlanmış düğmeler odak ve dokunma almaz.
        for (const item of this.toolbar.children) {
            if (item instanceof HTMLElement && item !== this.handle && item !== this.zoomProbe) {
                item.inert = value;
            }
        }

        this.sidebar.classList.toggle("sidebar--collapsed", value);
        this.handle.setAttribute("aria-expanded", String(!value));
        this.handle.setAttribute("aria-label", value ? "Araç çubuğunu aç" : "Araç çubuğunu kapat");
        this.handle.title = value ? "Araç çubuğunu aç" : "Çift tıkla: araç çubuğunu kapat";
        this.applySize();

    }

    private applySize(): void {

        this.toolbar.style.maxWidth = `${this.collapsed ? this.layout.folded : this.layout.expanded}px`;

    }

    /** Çubuğun içeriğiyle birlikte ekran pikseli olarak genişliği (kaydırma payı dahil). */
    private naturalWidth(): number {

        const toolbar = this.toolbar;
        const rect = toolbar.getBoundingClientRect();
        const scale = toolbar.offsetWidth > 0 ? rect.width / toolbar.offsetWidth : 1;

        return (toolbar.scrollWidth + toolbar.offsetWidth - toolbar.clientWidth) * scale;

    }

    /** Bütün düğmeler çubuğa döner; sığmazsa ☰ görünür ve düğmeler sırayla menüye geçer. */
    private fit(availableWidth: number): void {

        const menu = this.menu!;
        menu.setOpen(false);
        const overflowed = new Set<HTMLElement>();

        for (const item of this.order) {
            this.toolbar.insertBefore(item, menu.button);
        }

        menu.button.hidden = true;

        if (this.naturalWidth() > availableWidth) {
            menu.button.hidden = false;

            for (const { item } of this.overflow) {
                if (this.naturalWidth() <= availableWidth) {
                    break;
                }

                // Gizli düğme yer kaplamaz; görünür olunca yeniden yerleşim yapılır.
                if (!item.hidden) {
                    overflowed.add(item);
                    item.remove();
                }
            }
        }

        menu.fill(this.order, overflowed);

        for (const item of this.order) {
            item.inert = this.collapsed && !overflowed.has(item);
        }

        menu.button.inert = this.collapsed;

    }

    private update(): void {

        const sidebar = this.sidebar;
        const toolbar = this.toolbar;
        const wasCollapsed = this.collapsed;
        sidebar.classList.add("sidebar--measuring");
        sidebar.classList.remove("sidebar--collapsed");
        toolbar.style.maxWidth = "none";

        // Ölçümler ekran pikselidir; stil değerleri çubuğun büyütmesine (tahta) bölünür. Dar ekranda (telefon)
        // kenar payı küçülür; düğmeler CSS'te aynı eşikte küçülür.
        const zoom = this.zoom();
        const margin = window.innerWidth < 480 ? 8 : 16;
        const availableWidth = window.innerWidth - 2 * margin;
        this.fit(availableWidth);
        const rowWidth = this.naturalWidth();
        const rowHeight = toolbar.getBoundingClientRect().height;
        const handleBounds = this.handle.getBoundingClientRect();
        const frame = (toolbar.offsetWidth - toolbar.clientWidth) + 2 * parseFloat(getComputedStyle(toolbar).paddingLeft);
        sidebar.classList.toggle("sidebar--collapsed", wasCollapsed);

        const width = Math.min(rowWidth, availableWidth);
        const left = Math.max(margin, (window.innerWidth - width) / 2);
        sidebar.style.left = `${left / zoom}px`;
        this.layout = { expanded: width / zoom, folded: handleBounds.width / zoom + frame, left, width };
        document.body.style.setProperty("--toolbar-height", `${rowHeight}px`);

        this.updateZoomPlacement();
        this.applySize();
        void toolbar.offsetWidth;
        sidebar.classList.remove("sidebar--measuring");
        this.flyouts.placeOpen();

    }

    /** Alttaki çubuk yakınlaştırma düğmeleriyle çakışıyorsa düğmeler çubuğun üstüne çıkar (çizimler paneliyle kayar). */
    private updateZoomPlacement(): void {

        const body = document.body;
        const zoomControls = document.querySelector<HTMLElement>(".zoom-controls");
        let above = false;

        if (zoomControls !== null) {
            const panel = body.classList.contains("drawings-closed")
                ? 0 : document.querySelector(".drawings-panel")?.getBoundingClientRect().width ?? 0;
            const zoomLeft = window.innerWidth - panel - 16 - zoomControls.offsetWidth;
            above = zoomLeft < this.layout.left + this.layout.width;
        }

        if (body.classList.contains("zoom-above-toolbar") !== above) {
            body.classList.toggle("zoom-above-toolbar", above);
        }

    }

}
