import {
    defaultWidthForDeviceProfile,
    getLineProfile,
    widthsForDeviceProfile
} from "../../platform/DeviceProfile";
import { createControl, createFlyoutPanel, markSelected } from "./buttons";
import type { Flyouts } from "./Flyouts";

// Kalem kalınlığı: profilin (standart / akıllı tahta) değerleri; önizleme çubuğu değer aralığını 3–14 px bandına
// oranlar, böylece ince–kalın dizilimi korunur, çubuk daireleşmez.

export class WidthControl {

    public readonly control: HTMLDivElement;
    public readonly button: HTMLButtonElement;
    public readonly palette: HTMLDivElement;
    private readonly widths: number[];
    private readonly defaultWidth: number;
    private readonly paletteButtons: HTMLButtonElement[];

    private readonly flyouts: Flyouts;
    /** Seçilen kalınlığı araçlara verir. */
    private readonly apply: (lineWidth: number) => void;

    constructor(flyouts: Flyouts, apply: (lineWidth: number) => void) {

        this.flyouts = flyouts;
        this.apply = apply;

        const profile = getLineProfile();
        this.widths = widthsForDeviceProfile(profile);
        this.defaultWidth = defaultWidthForDeviceProfile(profile);

        this.button = document.createElement("button");
        this.button.type = "button";
        this.button.className = "sidebar__width-trigger";
        this.palette = createFlyoutPanel("sidebar__width-palette", "Kalem kalınlığı");
        this.paletteButtons = this.widths.map((lineWidth) => {
            const paletteButton = document.createElement("button");
            paletteButton.type = "button";
            paletteButton.className = "sidebar__width";
            paletteButton.style.setProperty("--line-width", `${this.preview(lineWidth)}px`);
            paletteButton.setAttribute("data-width", String(lineWidth));
            paletteButton.setAttribute("aria-label", `${lineWidth}`);
            paletteButton.title = `${lineWidth}`;
            paletteButton.addEventListener("click", () => this.select(lineWidth));
            return paletteButton;
        });
        this.palette.append(...this.paletteButtons);
        this.control = createControl(this.button, this.palette);
        flyouts.add(this.button, this.palette);
        this.button.addEventListener("click", () => flyouts.toggle(this.button, this.palette));

        this.reset();

    }

    /** Yeni çizim ve açılış: profilin varsayılan kalınlığı. */
    public reset(): void {

        this.select(this.defaultWidth);

    }

    private select(lineWidth: number): void {

        this.apply(lineWidth);
        this.button.style.setProperty("--line-width", `${this.preview(lineWidth)}px`);
        this.button.setAttribute("aria-label", `${lineWidth}`);
        this.button.title = `${lineWidth}`;
        markSelected(this.paletteButtons, this.paletteButtons[this.widths.indexOf(lineWidth)] ?? null, "sidebar__width--selected");
        this.flyouts.close(this.button, this.palette);

    }

    private preview(lineWidth: number): number {

        const min = this.widths[0];
        const max = this.widths[this.widths.length - 1];

        return max > min ? 3 + ((lineWidth - min) / (max - min)) * 11 : 8;

    }

}
