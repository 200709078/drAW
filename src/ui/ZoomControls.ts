import type { ViewportManager } from "../core/ViewportManager";

const ZOOM_IN_SVG = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"`,
    ` fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    `<circle cx="11" cy="11" r="8"/>`,
    `<path d="m21 21-4.3-4.3"/>`,
    `<path d="M11 8v6"/>`,
    `<path d="M8 11h6"/>`,
    `</svg>`
].join("");

const ZOOM_OUT_SVG = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"`,
    ` fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    `<circle cx="11" cy="11" r="8"/>`,
    `<path d="m21 21-4.3-4.3"/>`,
    `<path d="M8 11h6"/>`,
    `</svg>`
].join("");

// Yakınlaştırma üçlüsü (− | % | +): alt çubukta Hakkında'nın solunda tek grup; dar ekranda Hakkında'dan sonra ☰ menüsüne
// birlikte geçer ve orada alt alta üç satır olur: "Uzaklaştır", "Sıfırla", "Yakınlaştır" (kullanıcı istekleri, 2026-12-25).
// Satır yazıları çubukta gizlidir. Tıklama yayılmaz: menüdeyken art arda basılabilsin diye menü açık kalır.

export class ZoomControls {

    public readonly element: HTMLDivElement;
    private readonly viewport: ViewportManager;
    private readonly label: HTMLButtonElement;
    private readonly zoomInButton: HTMLButtonElement;
    private readonly zoomOutButton: HTMLButtonElement;

    constructor(viewport: ViewportManager) {

        this.viewport = viewport;

        const container = this.element = document.createElement("div");
        container.className = "sidebar__zoom";
        container.setAttribute("role", "group");
        container.setAttribute("aria-label", "Yakınlaştırma");

        const zoomOut = this.createButton("Uzaklaştır", () => {
            this.viewport.zoomAt(window.innerWidth / 2, window.innerHeight / 2, 0.8);
        });
        zoomOut.innerHTML = ZOOM_OUT_SVG;
        this.zoomOutButton = zoomOut;

        this.label = this.createButton("Yakınlaştırmayı sıfırla", () => {
            this.viewport.reset();
        });
        this.label.classList.add("sidebar__zoom-label");

        const zoomIn = this.createButton("Yakınlaştır", () => {
            this.viewport.zoomAt(window.innerWidth / 2, window.innerHeight / 2, 1.25);
        });
        zoomIn.innerHTML = ZOOM_IN_SVG;
        this.zoomInButton = zoomIn;

        container.append(
            ZoomControls.row(zoomOut, "Uzaklaştır"),
            ZoomControls.row(this.label, "Sıfırla"),
            ZoomControls.row(zoomIn, "Yakınlaştır")
        );

        this.viewport.addChangeListener(this.refresh);
        this.refresh();

    }

    /** Menüdeki satır: düğme ve yazısı; yazıya dokunmak düğmeye basmaktır. Çubukta yalnız düğme görünür. */
    private static row(button: HTMLButtonElement, text: string): HTMLDivElement {

        const row = document.createElement("div");
        row.className = "sidebar__zoom-row";
        const label = document.createElement("span");
        label.className = "sidebar__menu-label sidebar__zoom-text";
        label.setAttribute("aria-hidden", "true");
        label.textContent = text;
        label.addEventListener("click", () => button.click());
        row.append(button, label);

        return row;

    }

    private createButton(label: string, onClick: () => void): HTMLButtonElement {

        const button = document.createElement("button");
        button.type = "button";
        button.className = "sidebar__tool";
        button.title = label;
        button.setAttribute("aria-label", label);
        button.addEventListener("click", (event) => {
            event.preventDefault();
            // ☰ menüsü düğme tıklamasıyla kapanır; yakınlaştırmada açık kalsın.
            event.stopPropagation();
            onClick();
        });

        return button;

    }

    private readonly refresh = (): void => {

        this.label.textContent = `${Math.round(this.viewport.getScale() * 100)}%`;
        this.zoomInButton.disabled = this.viewport.isAtMaxScale();
        this.zoomOutButton.disabled = this.viewport.isAtMinScale();

    };

}
