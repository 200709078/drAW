import { copyButtonIcon, createControl, createFlyoutPanel, createIconButton, markSelected } from "./buttons";
import type { Flyouts } from "./Flyouts";

// Kalem, silgi ve şekil grupları: çubukta tek düğme, son seçilen seçeneğin simgesiyle. Grubun aracı etkin değilken
// düğme son seçeneği seçer; etkinken paletini açar. Kalem ve silgi gruplarının paleti yalnız seçili olmayan seçeneği gösterir.

export interface ToolGroupOption {
    label: string;
    icon: string;
    /** Seçeneğin aracını etkinleştirir. */
    activate: () => void;
}

export interface ToolGroupSpec {
    /** Düğmenin başlangıç etiketi (seçenek seçilene kadar). */
    buttonLabel: string;
    buttonIcon: string;
    /** Düğmenin ekran okuyucu adındaki ön ek: "Kalem: Normal Kalem". */
    ariaPrefix: string;
    paletteClass: string;
    paletteLabel: string;
    optionClass: string;
    options: readonly ToolGroupOption[];
    /** Grubun bir aracı etkin mi (düğme o zaman paleti açar). */
    isActive: () => boolean;
    /** Araç çubuğundaki seçili araç düğmesini gösterir. */
    markTool: (button: HTMLButtonElement) => void;
    /** Seçili seçenek palette gizlenir; palet yalnız ötekileri gösterir (kalem ve silgi grupları, 2026-12-25). */
    hideSelectedOption?: boolean;
}

export class ToolGroup {

    public readonly button: HTMLButtonElement;
    public readonly palette: HTMLDivElement;
    public readonly control: HTMLDivElement;
    public readonly optionButtons: HTMLButtonElement[];
    private readonly selectedClass: string;
    private lastIndex = 0;

    private readonly spec: ToolGroupSpec;
    private readonly flyouts: Flyouts;

    constructor(spec: ToolGroupSpec, flyouts: Flyouts) {

        this.spec = spec;
        this.flyouts = flyouts;

        this.selectedClass = `${spec.optionClass}--selected`;
        this.button = createIconButton(spec.buttonLabel, spec.buttonIcon, {
            className: "sidebar__tool",
            isSelected: false,
            selectedClass: "sidebar__tool--selected"
        });
        this.palette = createFlyoutPanel(spec.paletteClass, spec.paletteLabel);
        this.control = createControl(this.button, this.palette);
        this.optionButtons = spec.options.map((option, index) => createIconButton(option.label, option.icon, {
            className: spec.optionClass,
            isSelected: index === 0,
            selectedClass: this.selectedClass,
            onSelect: () => this.choose(index)
        }));
        this.palette.append(...this.optionButtons);
        flyouts.add(this.button, this.palette);
        this.show(0);

        this.button.addEventListener("click", () => {
            if (spec.isActive()) {
                this.flyouts.toggle(this.button, this.palette);
            } else {
                this.choose(this.lastIndex);
            }
        });

    }

    /** Seçeneği seçer: aracı etkinleştirir, düğmeyi seçili gösterir, paleti kapatır. */
    public choose(index: number): void {

        this.flyouts.closeAll();
        this.lastIndex = index;
        this.spec.options[index].activate();
        this.spec.markTool(this.button);
        this.show(index);

    }

    /** Yalnız gösterim: düğme seçeneğin simgesini ve adını alır, palette o seçenek işaretlenir. */
    public show(index: number): void {

        const selected = this.optionButtons[index];
        copyButtonIcon(this.button, selected);
        this.button.title = selected.title;
        this.button.setAttribute("aria-label", `${this.spec.ariaPrefix}: ${selected.title}`);
        markSelected(this.optionButtons, selected, this.selectedClass);
        if (this.spec.hideSelectedOption) {
            for (const button of this.optionButtons) button.hidden = button === selected;
        }
        this.flyouts.close(this.button, this.palette);

    }

}
