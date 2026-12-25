import { createControl, createFlyoutPanel, markSelected } from "./buttons";
import type { Flyouts } from "./Flyouts";

// Kalem rengi: renk düğmesi + palet, ve ayrı önceki renk düğmesi (tek dokunuşla son iki renk arası geçiş;
// hiçbir zaman ☰ menüsüne geçmez, hep rengin yanındadır). Seçili renk düğmede görünür; palet yalnız öteki renkleri
// sabit sırayla gösterir, önceki renk de paletteyken kalır (kullanıcı isteği, 2026-12-25).

const COLORS = [
    { name: "Kırmızı", value: "#ff0000" },
    { name: "Mavi", value: "#0000ff" },
    { name: "Siyah", value: "#000000" },
    { name: "Turuncu", value: "#ff8000" },
    { name: "Sarı", value: "#d4ac00" },
    { name: "Yeşil", value: "#00a000" },
    { name: "Lacivert", value: "#000080" },
    { name: "Mor", value: "#800080" }
];

export class ColorControl {

    public readonly control: HTMLDivElement;
    public readonly button: HTMLButtonElement;
    public readonly palette: HTMLDivElement;
    public readonly previousButton: HTMLButtonElement;
    private readonly preview: HTMLSpanElement;
    private readonly previousSwatch: HTMLSpanElement;
    private readonly paletteButtons: HTMLButtonElement[];
    private current = 0;
    private previous = 1;

    /** Seçilen rengi araçlara verir. */
    private readonly apply: (color: string) => void;

    constructor(flyouts: Flyouts, apply: (color: string) => void) {

        this.apply = apply;

        this.button = document.createElement("button");
        this.button.type = "button";
        this.button.className = "sidebar__color-trigger";
        this.preview = document.createElement("span");
        this.preview.className = "sidebar__color-preview";
        this.button.appendChild(this.preview);

        this.palette = createFlyoutPanel("sidebar__color-palette", "Kalem rengi");
        this.paletteButtons = COLORS.map((color, index) => {
            const paletteButton = document.createElement("button");
            paletteButton.type = "button";
            paletteButton.className = "sidebar__color";
            paletteButton.style.backgroundColor = color.value;
            paletteButton.setAttribute("aria-label", color.name);
            paletteButton.title = color.name;
            paletteButton.addEventListener("click", () => {
                this.select(index);
                flyouts.close(this.button, this.palette);
            });
            return paletteButton;
        });
        this.palette.append(...this.paletteButtons);
        this.control = createControl(this.button, this.palette);
        flyouts.add(this.button, this.palette);
        this.button.addEventListener("click", () => flyouts.toggle(this.button, this.palette));

        this.previousButton = document.createElement("button");
        this.previousButton.type = "button";
        this.previousButton.className = "sidebar__tool sidebar__prev-color";
        this.previousSwatch = document.createElement("span");
        this.previousSwatch.className = "sidebar__prev-color-swatch";
        this.previousButton.appendChild(this.previousSwatch);
        this.previousButton.addEventListener("click", () => this.select(this.previous));

        this.render();

    }

    /** Yeni çizim: kırmızı ve önceki renk mavi. */
    public reset(): void {

        this.current = 0;
        this.previous = 1;
        this.apply(COLORS[0].value);
        this.render();

    }

    private select(index: number): void {

        if (index === this.current) {
            return;
        }

        this.previous = this.current;
        this.current = index;
        this.apply(COLORS[index].value);
        this.render();

    }

    private render(): void {

        const current = COLORS[this.current];
        const previous = COLORS[this.previous];
        this.preview.style.backgroundColor = current.value;
        this.button.setAttribute("aria-label", `Renk: ${current.name}`);
        this.button.title = current.name;
        this.previousSwatch.style.backgroundColor = previous.value;
        this.previousButton.title = `Önceki Renk: ${previous.name}`;
        this.previousButton.setAttribute("aria-label", `Önceki renk: ${previous.name}`);
        markSelected(this.paletteButtons, this.paletteButtons[this.current], "sidebar__color--selected");
        this.paletteButtons.forEach((button, index) => {
            button.hidden = index === this.current;
        });

    }

}
