import { Tool } from "./Tool";
import { DrawingContext } from "../models/DrawingContext";
import { Document } from "../document/Document";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { HistoryManager } from "../core/HistoryManager";
import { ToolManager } from "../core/ToolManager";
import { SelectionTool } from "./SelectionTool";
import { CoordinateAxes } from "../document/CoordinateAxes";
import { createDraggedAxes, createTappedAxes, type VisibleArea } from "../shapes/AxesFactory";
import { readAxesPreferences } from "../shapes/AxesPreferences";

// Koordinat Düzlemi aracı (kullanıcı kararı, 2026-12-25): çubuktaki tek düğme; dokunma hazır düzlemi koyar (her yöne 5
// birim, I. bölgede sağa ve yukarı), sürükleme dikdörtgeni doldurur. Konunca seçim aracı onu seçer. Eski Şekiller aracının
// çizgi, dikdörtgen, çember ve üçgeni kaldırıldı; onları artık Sihirli Kalem yapar (kayıtlı şekiller olduğu gibi kalır).

// Bundan kısa sürükleme dokunma sayılır (ekran pikseli).
const TAP_DISTANCE = 12;
// Hazır düzlemin sığması gereken alanın ekran kenarlarından payı: üstte seçenek düğmeleri, sağda çizimler paneli oku,
// altta araç çubuğu (ekran pikseli).
const VISIBLE_MARGIN = { left: 8, top: 64, right: 48, bottom: 96 };

export class CoordinatePlaneTool extends Tool {

    private readonly document: Document;
    private readonly renderer: DocumentRenderer;
    private readonly history: HistoryManager;
    private readonly toolManager: ToolManager;
    private readonly selectionTool: SelectionTool;
    private previewAxes: CoordinateAxes | null;
    private startX: number;
    private startY: number;
    private activePointerId: number | null;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        toolManager: ToolManager,
        selectionTool: SelectionTool
    ) {

        super(drawingContext);

        this.document = document;
        this.renderer = renderer;
        this.history = history;
        this.toolManager = toolManager;
        this.selectionTool = selectionTool;
        this.startX = 0;
        this.startY = 0;
        this.previewAxes = null;
        this.activePointerId = null;

    }

    public override activate(): void {

        this.canvas.style.cursor = "crosshair";

    }

    public override deactivate(): void {

        this.clearPreview();
        this.activePointerId = null;
        this.history.discard();
        this.renderer.render();

    }

    public override onPointerDown(event: PointerEvent): void {

        // Yerleştirme sürerken ikinci parmağı yok say.
        if (this.activePointerId !== null) {
            return;
        }

        this.activePointerId = event.pointerId;
        this.history.begin();
        this.startX = this.worldX(event);
        this.startY = this.worldY(event);

    }

    public override onPointerMove(event: PointerEvent): void {

        if (this.activePointerId === null || event.pointerId !== this.activePointerId) {
            return;
        }

        const endX = this.worldX(event);
        const endY = this.worldY(event);

        this.previewAxes = this.isTap(endX, endY) ? null : this.axesFor(endX, endY);
        this.renderer.setPreviewAxes(this.previewAxes);
        this.renderer.render();

    }

    public override onPointerUp(event: PointerEvent): void {

        if (this.activePointerId === null || event.pointerId !== this.activePointerId) {
            return;
        }

        this.activePointerId = null;
        const axes = this.axesFor(this.worldX(event), this.worldY(event));

        this.clearPreview();
        this.document.getCurrentPage().addAxes(axes);
        this.history.commit();
        this.renderer.render();
        // Seçili gelir: seçenek düğmeleri hemen görünür.
        this.toolManager.setTool(this.selectionTool);
        this.selectionTool.selectAxes(axes);

    }

    public override cancel(): void {

        this.clearPreview();
        this.activePointerId = null;
        this.history.discard();
        this.renderer.render();

    }

    private isTap(endX: number, endY: number): boolean {

        const scale = this.drawingContext.getViewport().getScale();

        return Math.hypot(endX - this.startX, endY - this.startY) * scale < TAP_DISTANCE;

    }

    private axesFor(endX: number, endY: number): CoordinateAxes {

        const preferences = readAxesPreferences();

        return this.isTap(endX, endY)
            ? createTappedAxes(this.startX, this.startY, preferences, this.visibleArea())
            : createDraggedAxes(this.startX, this.startY, endX, endY, preferences);

    }

    /** Ekranın düzlem için kullanılabilir kısmı, dünya biriminde; tuval ölçülemiyorsa yok. */
    private visibleArea(): VisibleArea | undefined {

        const viewport = this.drawingContext.getViewport();
        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!(width > VISIBLE_MARGIN.left + VISIBLE_MARGIN.right) || !(height > VISIBLE_MARGIN.top + VISIBLE_MARGIN.bottom)) {
            return undefined;
        }

        return {
            minX: viewport.screenToWorldX(VISIBLE_MARGIN.left),
            minY: viewport.screenToWorldY(VISIBLE_MARGIN.top),
            maxX: viewport.screenToWorldX(width - VISIBLE_MARGIN.right),
            maxY: viewport.screenToWorldY(height - VISIBLE_MARGIN.bottom)
        };

    }

    private clearPreview(): void {

        if (this.previewAxes === null) {
            return;
        }

        this.previewAxes = null;
        this.renderer.setPreviewAxes(null);

    }

}
