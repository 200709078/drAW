import type { DocumentRenderer, GuideLineType } from "../../renderers/DocumentRenderer";
import squareIcon from "../../assets/icons/square.svg";
import gridIcon from "../../assets/icons/grid.svg";
import rowsIcon from "../../assets/icons/rows.svg";
import columnsIcon from "../../assets/icons/columns.svg";
import { copyButtonIcon, createControl, createFlyoutPanel, createIconButton, markSelected } from "./buttons";
import type { Flyouts } from "./Flyouts";

// Kılavuz çizgileri: çizgisiz, kareli, yatay ve dikey çizgili. Yeni çizimde çizgisize döner. Seçili kılavuz düğmede
// görünür; palet yalnız ötekileri gösterir (kullanıcı isteği, 2026-12-25; kalem, silgi ve şekil paletleri gibi).

const OPTIONS: Array<{ type: GuideLineType; label: string; icon: string }> = [
    { type: "none", label: "Çizgisiz", icon: squareIcon },
    { type: "grid", label: "Kareli", icon: gridIcon },
    { type: "rows", label: "Yatay Çizgili", icon: rowsIcon },
    { type: "columns", label: "Dikey Çizgili", icon: columnsIcon }
];

export class GuideControl {

    public readonly control: HTMLDivElement;
    private readonly button: HTMLButtonElement;
    private readonly palette: HTMLDivElement;
    private readonly optionButtons: HTMLButtonElement[];

    private readonly flyouts: Flyouts;
    private readonly documentRenderer: DocumentRenderer;

    constructor(flyouts: Flyouts, documentRenderer: DocumentRenderer) {

        this.flyouts = flyouts;
        this.documentRenderer = documentRenderer;

        this.button = createIconButton("Çizgisiz", squareIcon, { className: "sidebar__tool" });
        this.button.setAttribute("aria-label", "Kılavuz Çizgileri: Çizgisiz");
        this.palette = createFlyoutPanel("sidebar__guideline-palette", "Kılavuz çizgileri");
        this.optionButtons = OPTIONS.map((option, index) => createIconButton(option.label, option.icon, {
            className: "sidebar__guideline-option",
            isSelected: option.type === "none",
            selectedClass: "sidebar__guideline-option--selected",
            onSelect: () => this.select(index)
        }));
        this.optionButtons[0].hidden = true;
        this.palette.append(...this.optionButtons);
        this.control = createControl(this.button, this.palette);
        flyouts.add(this.button, this.palette);
        this.button.addEventListener("click", () => flyouts.toggle(this.button, this.palette));

    }

    public reset(): void {

        this.select(0);

    }

    private select(index: number): void {

        const selected = this.optionButtons[index];
        this.documentRenderer.setGuideLines(OPTIONS[index].type);
        this.documentRenderer.render();
        copyButtonIcon(this.button, selected);
        this.button.title = selected.title;
        this.button.setAttribute("aria-label", `Kılavuz Çizgileri: ${selected.title}`);
        markSelected(this.optionButtons, selected, "sidebar__guideline-option--selected");
        for (const button of this.optionButtons) button.hidden = button === selected;
        this.flyouts.closeAll();

    }

}
