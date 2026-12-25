import { ToolManager } from "../core/ToolManager";
import { Document } from "../document/Document";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { EraserTool } from "../tools/EraserTool";
import { HighlighterTool } from "../tools/HighlighterTool";
import { MagicPenTool } from "../tools/MagicPenTool";
import { SelectionTool } from "../tools/SelectionTool";
import { PenTool } from "../tools/PenTool";
import { PartialEraserTool } from "../tools/PartialEraserTool";
import { TextTool } from "../tools/TextTool";
import type { QuickCaptureController } from "../capture/QuickCaptureController";
import { HistoryManager } from "../core/HistoryManager";
import { EraserIdleReturn } from "../core/EraserIdleReturn";
import { ShapesTool, type ShapeKind } from "../tools/ShapesTool";
import { AutoSaveManager } from "../autosave/AutoSaveManager";
import type { DrawingRepository } from "../storage/DrawingRepository";
import type { LinkedPhotoManager } from "../photos/LinkedPhotoManager";
import { ABOUT_ICON, openAboutDialog } from "./AboutDialog";
import { DrawingsPanel } from "./DrawingsPanel";
import { showStorageError } from "./StorageErrorDialog";
import { closeTextEditor } from "./TextEditor";
import { createIconButton, markSelected } from "./toolbar/buttons";
import { CaptureControl } from "./toolbar/CaptureControl";
import { installCanvasTapGuard } from "./toolbar/CanvasTapGuard";
import { ColorControl } from "./toolbar/ColorControl";
import { Flyouts } from "./toolbar/Flyouts";
import { GuideControl } from "./toolbar/GuideControl";
import { HistoryControls } from "./toolbar/HistoryControls";
import { OverflowMenu, type OverflowEntry } from "./toolbar/OverflowMenu";
import { ToolbarLayout } from "./toolbar/ToolbarLayout";
import { ToolGroup } from "./toolbar/ToolGroup";
import { WidthControl } from "./toolbar/WidthControl";
import pencilIcon from "../assets/icons/pencil.svg";
import highlighterIcon from "../assets/icons/highlighter.svg";
import magicPenIcon from "../assets/icons/magic_pen.svg";
import eraserNormalIcon from "../assets/icons/eraser_normal.svg";
import eraserStrokeIcon from "../assets/icons/eraser_stroke.svg";
import selectMoveIcon from "../assets/icons/select_move.svg";
import rectangleIcon from "../assets/icons/rectangle.svg";
import circleIcon from "../assets/icons/circle.svg";
import triangleIcon from "../assets/icons/triangle.svg";
import lineIcon from "../assets/icons/line.svg";
import axesIcon from "../assets/icons/axes.svg";
import newDrawIcon from "../assets/icons/newdraw.svg";
import textIcon from "../assets/icons/text.svg";

/**
 * Alttaki araç çubuğu: parçaları `toolbar/` altındaki modüllerde (2026-12-13'te bölündü). Bu sınıf onları kurar,
 * çubuktaki sırayı ve ☰ menüsüne geçiş sırasını belirler, araç değişimini düğmelere yansıtır ve Yeni Çizim'i yürütür.
 */
export class ToolbarPanel {

    private readonly newDrawButton: HTMLButtonElement;
    private readonly drawingsPanel: DrawingsPanel;
    private readonly flyouts: Flyouts;
    private readonly menu: OverflowMenu;

    public getNewDrawButton(): HTMLButtonElement {

        return this.newDrawButton;

    }

    public getDrawingsPanel(): DrawingsPanel {

        return this.drawingsPanel;

    }

    // Android geri tuşu: önce açık palet, sonra ☰ menüsü, sonra çizimler paneli kapanır; açık bir şey yoksa false.
    public closeOpenPanel(): boolean {

        if (this.closePalette()) {
            return true;
        }

        if (this.drawingsPanel.isOpen()) {
            this.drawingsPanel.close();
            return true;
        }

        return false;

    }

    constructor(
        toolManager: ToolManager,
        penTool: PenTool,
        eraserTool: EraserTool,
        highlighterTool: HighlighterTool,
        magicPenTool: MagicPenTool,
        selectionTool: SelectionTool,
        partialEraserTool: PartialEraserTool,
        drawingDocument: Document,
        documentRenderer: DocumentRenderer,
        historyManager: HistoryManager,
        shapesTool: ShapesTool,
        autoSaveManager: AutoSaveManager,
        repository: DrawingRepository,
        canvas: HTMLCanvasElement,
        photoLinkManager: LinkedPhotoManager | null = null,
        textTool: TextTool,
        quickCapture: QuickCaptureController,
        zoomControls: HTMLElement
    ) {

        const sidebar = document.createElement("aside");
        sidebar.className = "sidebar";
        sidebar.setAttribute("aria-label", "Araçlar");
        const toolbar = document.createElement("div");
        toolbar.className = "sidebar__toolbar";

        // Sıra (çubukta soldan sağa) ve ☰ menüsüne geçiş sırası aşağıda tanımlanır; yerleşim ikisini kullanır.
        const order: HTMLElement[] = [];
        const overflow: OverflowEntry[] = [];
        // Paletler çubuğun büyütmesini (tahtada 1,2) yerleşimden okur.
        let layout: ToolbarLayout;
        const flyouts = this.flyouts = new Flyouts(() => layout.zoom());
        layout = new ToolbarLayout(sidebar, toolbar, order, overflow, flyouts);

        this.drawingsPanel = new DrawingsPanel({
            repository,
            autoSaveManager,
            toolManager,
            selectionTool,
            drawingDocument,
            documentRenderer,
            historyManager,
            canvas
        });
        const prevDrawingButton = this.drawingsPanel.getPrevButton();
        const nextDrawingButton = this.drawingsPanel.getNextButton();

        const linkButton = document.createElement("button");
        linkButton.type = "button";
        linkButton.className = "sidebar__tool";

        if (photoLinkManager !== null) {
            photoLinkManager.attachButton(linkButton);
        } else {
            linkButton.hidden = true;
        }

        // Çubukta seçili araç: kalem, silgi, şekil, seç-taşı, metin düğmelerinden biri.
        const toolButtons: HTMLButtonElement[] = [];
        const markTool = (button: HTMLButtonElement | null): void => markSelected(toolButtons, button, "sidebar__tool--selected");

        // Kalem grubunun sırası: Normal Kalem, Sihirli Kalem, Fosforlu Kalem (palet ve düğme bu sırayı kullanır).
        const penTools: PenTool[] = [penTool, magicPenTool, highlighterTool];
        const pen = new ToolGroup({
            buttonLabel: "Kalem", buttonIcon: pencilIcon, ariaPrefix: "Kalem",
            paletteClass: "sidebar__pen-palette", paletteLabel: "Kalem türü", optionClass: "sidebar__pen-option",
            options: [
                { label: "Normal Kalem", icon: pencilIcon, activate: () => toolManager.setTool(penTool) },
                // Sihirli Kalem: çizilen şekli düzeltir (2026-12-25).
                { label: "Sihirli Kalem", icon: magicPenIcon, activate: () => toolManager.setTool(magicPenTool) },
                { label: "Fosforlu Kalem", icon: highlighterIcon, activate: () => toolManager.setTool(highlighterTool) }
            ],
            isActive: () => penTools.some((tool) => tool === toolManager.getActiveTool()),
            markTool
        }, flyouts);
        const eraser = new ToolGroup({
            buttonLabel: "Normal Silgi", buttonIcon: eraserNormalIcon, ariaPrefix: "Silgi",
            paletteClass: "sidebar__eraser-palette", paletteLabel: "Silgi türü", optionClass: "sidebar__eraser-option",
            options: [
                { label: "Normal Silgi", icon: eraserNormalIcon, activate: () => toolManager.setTool(partialEraserTool) },
                { label: "Çizgi Silgi", icon: eraserStrokeIcon, activate: () => toolManager.setTool(eraserTool) }
            ],
            isActive: () => toolManager.getActiveTool() === partialEraserTool || toolManager.getActiveTool() === eraserTool,
            markTool
        }, flyouts);
        // Koordinat Eksenleri başta: açılışta Şekil düğmesi onu gösterir (kullanıcı isteği, 2026-12-25).
        const shapeOptions: Array<{ type: ShapeKind; label: string; icon: string }> = [
            { type: "axes", label: "Koordinat Eksenleri", icon: axesIcon },
            { type: "line", label: "Çizgi", icon: lineIcon },
            { type: "rectangle", label: "Dikdörtgen", icon: rectangleIcon },
            { type: "ellipse", label: "Çember", icon: circleIcon },
            { type: "triangle", label: "Üçgen", icon: triangleIcon }
        ];
        const shapes = new ToolGroup({
            buttonLabel: "Şekil", buttonIcon: axesIcon, ariaPrefix: "Şekil",
            paletteClass: "sidebar__shapes-palette", paletteLabel: "Şekil türü", optionClass: "sidebar__shape-option",
            options: shapeOptions.map(({ type, label, icon }) => ({
                label, icon, activate: () => { toolManager.setTool(shapesTool); shapesTool.setShapeType(type); }
            })),
            isActive: () => toolManager.getActiveTool() === shapesTool,
            markTool
        }, flyouts);

        const selectionButton = createIconButton("Seç ve Taşı", selectMoveIcon, {
            className: "sidebar__tool",
            isSelected: false,
            selectedClass: "sidebar__tool--selected",
            onSelect: () => toolManager.setTool(selectionTool)
        });
        const textButton = createIconButton("Metin", textIcon, {
            className: "sidebar__tool",
            isSelected: false,
            selectedClass: "sidebar__tool--selected",
            onSelect: () => toolManager.setTool(textTool)
        });
        toolButtons.push(pen.button, eraser.button, shapes.button, selectionButton, textButton);
        markTool(pen.button);

        const color = new ColorControl(flyouts, (value) => {
            for (const tool of penTools) {
                tool.setColor(value);
            }
        });
        const width = new WidthControl(flyouts, (lineWidth) => {
            for (const tool of [...penTools, eraserTool, partialEraserTool]) {
                tool.setLineWidth(lineWidth);
            }
        });
        const guides = new GuideControl(flyouts, documentRenderer);
        const capture = new CaptureControl(flyouts, quickCapture);
        const history = new HistoryControls(historyManager, toolManager, documentRenderer);

        const newDrawButton = this.newDrawButton = createIconButton("Yeni Çizim", newDrawIcon, { className: "sidebar__history" });
        const startNewDrawing = async (): Promise<void> => {
            const nextPhoto = photoLinkManager !== null ? await photoLinkManager.prepareNewDrawing() : null;

            if (nextPhoto === undefined) {
                return;
            }

            try {
                // Dokunmada/fokus değişmeden tetiklenen geçişte de son metni önce kaydet.
                closeTextEditor();
                await autoSaveManager.newDrawing();
            } catch (error) {
                photoLinkManager?.cancelPreparedNewDrawing();
                await showStorageError(error);
                return;
            }

            if (photoLinkManager !== null && !photoLinkManager.beginPreparedNewDrawing()) {
                return;
            }

            const activeTool = toolManager.getActiveTool();
            activeTool?.cancel();
            // Fotoğraf kalem etkinken de seçilmiş olabilir; eski çerçeveyi temizle.
            if (activeTool !== selectionTool) {
                selectionTool.cancel();
            }
            drawingDocument.clearCurrentPage();
            historyManager.reset();
            autoSaveManager.resetActiveDocument();
            documentRenderer.render();

            // Yeni çizim varsayılanlarla başlar: çizgisiz, kırmızı, profilin kalınlığı, gruplarda ilk seçenek, kalem.
            guides.reset();
            color.reset();
            width.reset();
            shapes.choose(0);
            eraser.choose(0);
            pen.choose(0);

            photoLinkManager?.placePreparedPhoto(nextPhoto);
            window.dispatchEvent(new CustomEvent("newdraw:started"));
        };
        const runNewDrawing = async (): Promise<void> => {
            // Fotoğraf hazırlanırken ve kayıt sürerken ikinci bir geçiş başlatma.
            if (newDrawButton.disabled) {
                return;
            }

            newDrawButton.disabled = true;

            try {
                await startNewDrawing();
            } finally {
                newDrawButton.disabled = false;
            }
        };
        newDrawButton.addEventListener("click", () => {
            void runNewDrawing();
        });
        // Bağ kopukken soluk ada dokunulunca son fotoğraf dolu bir çizimin yerine yeni çizimde açılır.
        photoLinkManager?.setNewDrawingRunner(runNewDrawing);

        // Hakkında: çubuğun en sağında; dar ekranda ☰ menüsüne ilk o geçer (kullanıcı isteği, 2026-12-25).
        const aboutButton = document.createElement("button");
        aboutButton.type = "button";
        aboutButton.className = "sidebar__tool sidebar__about";
        aboutButton.title = "Hakkında";
        aboutButton.setAttribute("aria-label", "Hakkında");
        aboutButton.innerHTML = ABOUT_ICON;
        aboutButton.addEventListener("click", () => openAboutDialog());

        // Çubuktaki sıra. Menüye geçiş sırası: önce az kullanılanlar; geri al, yinele, kalem, silgi, renk ve önceki
        // renk hiçbir zaman menüye geçmez (önceki renk hep rengin yanındadır).
        order.push(
            color.control,
            color.previousButton,
            width.control,
            history.undoButton,
            history.redoButton,
            pen.control,
            eraser.control,
            selectionButton,
            newDrawButton,
            prevDrawingButton,
            nextDrawingButton,
            linkButton,
            shapes.control,
            textButton,
            ...(quickCapture.isAvailable() ? [capture.control] : []),
            guides.control,
            zoomControls,
            aboutButton
        );
        // Yakınlaştırma üçlüsü Hakkında'dan hemen sonra, takım olarak menüye geçer; satır yazılarını kendisi taşır.
        overflow.push(
            { item: aboutButton, label: () => "Hakkında" },
            { item: zoomControls },
            { item: guides.control, label: () => "Kılavuz Çizgileri" },
            ...(quickCapture.isAvailable() ? [{ item: capture.control, label: () => "Ekran Alıntısı" }] : []),
            { item: linkButton, label: () => linkButton.title || "Klasör Bağla" },
            { item: nextDrawingButton, label: () => "Sonraki Çizim" },
            { item: prevDrawingButton, label: () => "Önceki Çizim" },
            { item: newDrawButton, label: () => "Yeni Çizim" },
            { item: textButton, label: () => "Metin" },
            { item: shapes.control, label: () => "Şekiller" },
            { item: selectionButton, label: () => "Seç ve Taşı" },
            { item: width.control, label: () => "Kalınlık" }
        );
        this.menu = new OverflowMenu(overflow, flyouts, sidebar, layout.zoom);

        // Araç başka yoldan da değişebilir (kısayol, silginin kaleme dönmesi, metin aracı): düğmeler izler.
        toolManager.addChangeListener(() => {
            capture.close();
            const activeTool = toolManager.getActiveTool();
            markTool(null);

            const penIndex = penTools.findIndex((tool) => tool === activeTool);

            if (penIndex !== -1) {
                markTool(pen.button);
                pen.show(penIndex);
            } else if (activeTool === partialEraserTool || activeTool === eraserTool) {
                markTool(eraser.button);
                eraser.show(activeTool === partialEraserTool ? 0 : 1);
            } else if (activeTool === shapesTool) {
                markTool(shapes.button);
            } else if (activeTool === selectionTool) {
                markTool(selectionButton);
            } else if (activeTool === textTool) {
                markTool(textButton);
            }
        });

        installCanvasTapGuard(
            canvas,
            () => this.menu.isOpen() || this.drawingsPanel.isOpen() || flyouts.anyOpen(),
            () => {
                flyouts.closeAll();
                this.menu.setOpen(false);

                if (this.drawingsPanel.isOpen()) {
                    this.drawingsPanel.close();
                }
            }
        );

        document.addEventListener("keydown", (event) => {
            const target = event.target;

            if (event.key !== "Escape" || (target instanceof HTMLElement &&
                (target.isContentEditable || target.closest("input, textarea, select") !== null))) {
                return;
            }

            if (this.closePalette()) {
                event.preventDefault();
            }
        });

        layout.start(this.menu, [linkButton]);

        new EraserIdleReturn(toolManager, [eraserTool, partialEraserTool], () => pen.choose(0));

    }

    // Esc ve Android geri tuşu: önce açık palet, sonra ☰ menüsü.
    private closePalette(): boolean {

        if (this.flyouts.anyOpen()) {
            this.flyouts.closeAll();
            return true;
        }

        if (this.menu.isOpen()) {
            this.menu.setOpen(false);
            return true;
        }

        return false;

    }

}
