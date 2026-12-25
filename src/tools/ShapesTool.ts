import { Tool } from "./Tool";
import { DrawingContext } from "../models/DrawingContext";
import { Document } from "../document/Document";
import { Stroke } from "../document/Stroke";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { HistoryManager } from "../core/HistoryManager";
import { ToolManager } from "../core/ToolManager";
import { PenTool } from "./PenTool";
import { SelectionTool } from "./SelectionTool";
import { getShapePointFactory, type ShapeType } from "../shapes/ShapeFactory";
import { shapeLineWidthForProfile, type LineProfile } from "../platform/DeviceProfile";
import { CoordinateAxes } from "../document/CoordinateAxes";
import { createDraggedAxes, createTappedAxes } from "../shapes/AxesFactory";
import { readAxesPreferences } from "../shapes/AxesPreferences";

const MIN_SHAPE_SIZE = 2;
// Koordinat eksenlerinde bundan kısa sürükleme dokunma sayılır: hazır eksen takımı gelir (ekran pikseli).
const AXES_TAP_DISTANCE = 12;

/** Şekiller grubundaki seçenekler: çizgiden oluşan şekiller ve koordinat eksenleri (ayrı nesne). */
export type ShapeKind = ShapeType | "axes";

export class ShapesTool extends Tool {

    private readonly document: Document;
    private readonly renderer: DocumentRenderer;
    private readonly history: HistoryManager;
    private readonly toolManager: ToolManager;
    private readonly penTool: PenTool;
    private readonly selectionTool: SelectionTool;
    private readonly lineProfile: LineProfile;
    private shapeType: ShapeKind;
    private previewAxes: CoordinateAxes | null;
    private startX: number;
    private startY: number;
    private previewStroke: Stroke | null;
    private activePointerId: number | null;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        toolManager: ToolManager,
        penTool: PenTool,
        selectionTool: SelectionTool,
        shapeType: ShapeKind = "rectangle",
        lineProfile: LineProfile = "standard"
    ) {

        super(drawingContext);

        this.document = document;
        this.renderer = renderer;
        this.history = history;
        this.toolManager = toolManager;
        this.penTool = penTool;
        this.selectionTool = selectionTool;
        this.lineProfile = lineProfile;
        this.shapeType = shapeType;
        this.startX = 0;
        this.startY = 0;
        this.previewStroke = null;
        this.previewAxes = null;
        this.activePointerId = null;

    }

    public override activate(): void {

        this.canvas.style.cursor = "crosshair";

    }

    public override deactivate(): void {

        this.clearAxesPreview();
        this.previewStroke = null;
        this.activePointerId = null;
        this.history.discard();
        this.renderer.render();

    }

    public override onPointerDown(event: PointerEvent): void {

        // Önizleme sürerken ikinci parmağı yok say.
        if (this.previewStroke !== null || (this.shapeType === "axes" && this.activePointerId !== null)) {
            return;
        }

        this.activePointerId = event.pointerId;
        this.history.begin();

        this.startX = this.worldX(event);
        this.startY = this.worldY(event);

        if (this.shapeType === "axes") {
            return;
        }

        this.previewStroke = this.createStroke(this.startX, this.startY);

    }

    public override onPointerMove(event: PointerEvent): void {

        if (this.shapeType === "axes") {
            this.moveAxes(event);

            return;
        }

        if (this.previewStroke === null) {
            return;
        }

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.previewStroke = this.createStroke(this.worldX(event), this.worldY(event));
        this.renderer.render(this.previewStroke);

    }

    public override onPointerUp(event: PointerEvent): void {

        if (this.shapeType === "axes") {
            this.finishAxes(event);

            return;
        }

        if (this.previewStroke === null) {
            return;
        }

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.activePointerId = null;
        const stroke = this.createStroke(this.worldX(event), this.worldY(event));

        this.previewStroke = null;

        if (this.isDegenerate(stroke)) {
            this.history.discard();
            this.renderer.render();

            return;
        }

        this.document.getCurrentPage().addStroke(stroke);
        this.history.commit();
        this.renderer.render();
        this.toolManager.setTool(this.selectionTool);
        this.selectionTool.selectStroke(stroke);

    }

    public override cancel(): void {

        this.clearAxesPreview();
        this.previewStroke = null;
        this.activePointerId = null;
        this.history.discard();
        this.renderer.render();

    }

    public setShapeType(shapeType: ShapeKind): void {

        this.shapeType = shapeType;

    }

    public getShapeType(): ShapeKind {

        return this.shapeType;

    }

    private isAxesTap(endX: number, endY: number): boolean {

        const scale = this.drawingContext.getViewport().getScale();

        return Math.hypot(endX - this.startX, endY - this.startY) * scale < AXES_TAP_DISTANCE;

    }

    private axesFor(endX: number, endY: number): CoordinateAxes {

        const preferences = readAxesPreferences();

        return this.isAxesTap(endX, endY)
            ? createTappedAxes(this.startX, this.startY, preferences)
            : createDraggedAxes(this.startX, this.startY, endX, endY, preferences);

    }

    private moveAxes(event: PointerEvent): void {

        if (this.activePointerId === null || event.pointerId !== this.activePointerId) {
            return;
        }

        const endX = this.worldX(event);
        const endY = this.worldY(event);

        this.previewAxes = this.isAxesTap(endX, endY) ? null : this.axesFor(endX, endY);
        this.renderer.setPreviewAxes(this.previewAxes);
        this.renderer.render();

    }

    private finishAxes(event: PointerEvent): void {

        if (this.activePointerId === null || event.pointerId !== this.activePointerId) {
            return;
        }

        this.activePointerId = null;
        const axes = this.axesFor(this.worldX(event), this.worldY(event));

        this.clearAxesPreview();
        this.document.getCurrentPage().addAxes(axes);
        this.history.commit();
        this.renderer.render();
        // Şekillerdeki gibi seçili gelir: seçenek düğmeleri hemen görünür.
        this.toolManager.setTool(this.selectionTool);
        this.selectionTool.selectAxes(axes);

    }

    private clearAxesPreview(): void {

        if (this.previewAxes === null) {
            return;
        }

        this.previewAxes = null;
        this.renderer.setPreviewAxes(null);

    }

    private createStroke(endX: number, endY: number): Stroke {

        const stroke = new Stroke(
            this.penTool.getColor(),
            shapeLineWidthForProfile(this.penTool.getLineWidth(), this.lineProfile),
            1,
            true
        );
        const points = getShapePointFactory(this.shapeType === "axes" ? "line" : this.shapeType)({
            startX: this.startX,
            startY: this.startY,
            endX,
            endY
        });

        for (const point of points) {
            stroke.addPoint(point);
        }

        return stroke;

    }

    private isDegenerate(stroke: Stroke): boolean {

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        for (const point of stroke.getPoints()) {
            minX = Math.min(minX, point.getX());
            minY = Math.min(minY, point.getY());
            maxX = Math.max(maxX, point.getX());
            maxY = Math.max(maxY, point.getY());
        }

        return maxX - minX < MIN_SHAPE_SIZE && maxY - minY < MIN_SHAPE_SIZE;

    }

}
