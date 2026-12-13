import type { QuickCaptureController } from "../../capture/QuickCaptureController";
import type { CaptureMode } from "../../capture/QuickCaptureBridge";
import quickCaptureIcon from "../../assets/icons/quick-capture.svg";
import captureScreenIcon from "../../assets/icons/capture-screen.svg";
import captureAreaIcon from "../../assets/icons/capture-area.svg";
import { createControl, createFlyoutPanel, createIconButton } from "./buttons";
import type { Flyouts } from "./Flyouts";

// Ekran alıntısı (yalnız Windows/Linux masaüstü): Tam Ekran ve Alan. Palet açılınca seçim penceresi gizli hazırlanır.

export class CaptureControl {

    public readonly control: HTMLDivElement;
    private readonly button: HTMLButtonElement;
    private readonly palette: HTMLDivElement;

    private readonly flyouts: Flyouts;

    constructor(flyouts: Flyouts, quickCapture: QuickCaptureController) {

        this.flyouts = flyouts;

        this.button = createIconButton("Ekran Alıntısı", quickCaptureIcon, { className: "sidebar__tool" });
        this.palette = createFlyoutPanel("sidebar__capture-palette", "Alıntı türü");
        this.control = createControl(this.button, this.palette);
        flyouts.add(this.button, this.palette);

        for (const [mode, label, icon] of [
            ["screen", "Tam Ekran", captureScreenIcon], ["area", "Alan", captureAreaIcon]
        ] as const) {
            const option = createIconButton(label, icon, { className: "sidebar__capture-option" });
            option.addEventListener("click", async () => {
                flyouts.closeAll();
                this.button.disabled = true;
                try { await quickCapture.take(mode as CaptureMode); }
                finally { this.button.disabled = false; }
            });
            this.palette.append(option);
        }

        this.button.addEventListener("click", () => {
            if (!quickCapture.isAvailable()) return;
            flyouts.toggle(this.button, this.palette);
            if (!this.palette.hidden) quickCapture.prepare();
        });

    }

    public close(): void {

        this.flyouts.close(this.button, this.palette);

    }

}
