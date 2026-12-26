import { Document } from "../document/Document";
import { Point } from "../document/Point";
import { Stroke } from "../document/Stroke";
import { DrawingContext } from "../models/DrawingContext";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { Tool } from "./Tool";
import { distanceToArrowHeads } from "../shapes/ArrowHead";
import { expandShapeGroups } from "../shapes/ShapeCompanions";
import { HistoryManager } from "../core/HistoryManager";
import { EraserIndicator } from "../ui/EraserIndicator";
import { defaultWidthForDeviceProfile, eraserRadiusForProfile, type LineProfile } from "../platform/DeviceProfile";

export const ERASER_CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath fill='%23fda4af' stroke='%239e2940' stroke-width='1.5' stroke-linejoin='round' d='m5 27 4-12L20 4l8 8-11 11z'/%3E%3Cpath fill='%23f8fafc' stroke='%2394a3b8' stroke-width='1.5' stroke-linejoin='round' d='m5 27 4-12 8 8z'/%3E%3Cpath fill='%23fecdd3' d='m20 4 8 8-2.5 2.5-8-8z'/%3E%3C/svg%3E\") 5 27, cell";

export class EraserTool extends Tool {

    private readonly document: Document;
    private readonly renderer: DocumentRenderer;
    private readonly history: HistoryManager;
    private isErasing: boolean;
    private activePointerId: number | null;
    private indicator: EraserIndicator | null;
    private radius: number;
    private readonly lineProfile: LineProfile;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        lineProfile: LineProfile = "standard"
    ) {

        super(drawingContext);

        this.document = document;
        this.renderer = renderer;
        this.history = history;
        this.isErasing = false;
        this.activePointerId = null;
        this.indicator = null;
        this.lineProfile = lineProfile;
        this.radius = eraserRadiusForProfile(defaultWidthForDeviceProfile(lineProfile), lineProfile);

    }

    public override activate(): void {

        this.canvas.style.cursor = ERASER_CURSOR;
        this.indicator = new EraserIndicator();
        this.canvas.addEventListener("mousemove", this.handleHover);
        this.canvas.addEventListener("mouseleave", this.handleHoverLeave);

    }

    public override deactivate(): void {

        this.canvas.removeEventListener("mousemove", this.handleHover);
        this.canvas.removeEventListener("mouseleave", this.handleHoverLeave);
        this.indicator?.destroy();
        this.indicator = null;
        this.isErasing = false;
        this.activePointerId = null;
        this.history.commit();

    }

    private readonly handleHover = (event: MouseEvent): void => {

        this.indicator?.move(event.clientX, event.clientY, this.screenRadius());

    };

    private readonly handleHoverLeave = (): void => {

        if (!this.isErasing) {
            this.indicator?.hide();
        }

    };

    private screenRadius(): number {

        return this.radius * this.drawingContext.getViewport().getScale();

    }

    public override onPointerDown(event: PointerEvent): void {

        // Silme sürerken ikinci parmağı yok say.
        if (this.isErasing) {
            return;
        }

        this.activePointerId = event.pointerId;
        this.history.begin();
        this.isErasing = true;
        this.eraseAt(this.worldX(event), this.worldY(event));
        this.indicator?.move(event.clientX, event.clientY, this.screenRadius());

    }

    public override onPointerMove(event: PointerEvent): void {

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        if (this.isErasing) {
            this.eraseAt(this.worldX(event), this.worldY(event));
            this.indicator?.move(event.clientX, event.clientY, this.screenRadius());
        }

    }

    public override onPointerUp(event: PointerEvent): void {

        if (!this.isErasing || event.pointerId !== this.activePointerId) {
            return;
        }

        this.activePointerId = null;
        this.eraseAt(this.worldX(event), this.worldY(event));
        this.isErasing = false;
        this.history.commit();

        if (event.pointerType === "touch") {
            this.indicator?.hide();
        } else {
            this.indicator?.move(event.clientX, event.clientY, this.screenRadius());
        }

    }

    public override cancel(): void {

        this.isErasing = false;
        this.activePointerId = null;
        this.indicator?.hide();
        this.history.commit();

    }

    public setLineWidth(lineWidth: number): void {

        if (Number.isFinite(lineWidth) && lineWidth > 0) {
            this.radius = eraserRadiusForProfile(lineWidth, this.lineProfile);
        }

    }

    private eraseAt(x: number, y: number): void {

        const page = this.document.getCurrentPage();
        let hasChanged = false;

        // Çember silinince merkezi, dik üçgen silinince diklik sembolü de gider (kullanıcı kararı 2026-12-26).
        for (const stroke of expandShapeGroups(page.getStrokes(), page.getStrokes().filter((stroke) => {
            return this.isStrokeHit(stroke, x, y);
        }))) {
            page.removeStroke(stroke);
            hasChanged = true;
        }

        for (const image of [...page.getImages()]) {
            // Fotoğraf bütünüyle silinir; dokunma noktası gerçek sınırları içinde olmalı.
            if (image.hitTest(x, y)) {
                page.removeImage(image);
                hasChanged = true;
            }
        }

        // Çizgi Silgi eksen çizgisine değince eksen takımını bütün siler (Normal Silgi eksenlere dokunmaz).
        for (const axes of [...page.getAxes()]) {
            if (axes.hitTest(x, y, this.radius)) {
                page.removeAxes(axes);
                hasChanged = true;
            }
        }

        for (const text of [...page.getTexts()]) {
            if (text.hitTest(x, y, this.renderer.getTextBounds(text), this.radius)) {
                page.removeText(text);
                this.renderer.removeSelectedText(text);
                hasChanged = true;
            }
        }

        if (hasChanged) {
            this.renderer.render();
        }

    }

    private isStrokeHit(stroke: Stroke, x: number, y: number): boolean {

        const points = stroke.getPoints();

        if (points.length === 0) {
            return false;
        }

        if (points.length === 1) {
            return this.getDistance(points[0].getX(), points[0].getY(), x, y) <= (
                this.radius + this.getLineWidth(stroke, points[0]) / 2
            );
        }

        // Ok ucu da çizginin parçası: değince çizgi silinir.
        if (distanceToArrowHeads(stroke, x, y) <= this.radius) {
            return true;
        }

        for (let index = 1; index < points.length; index++) {
            const startPoint = points[index - 1];
            const endPoint = points[index];
            const distance = this.getDistanceToSegment(
                x,
                y,
                startPoint.getX(),
                startPoint.getY(),
                endPoint.getX(),
                endPoint.getY()
            );
            const lineWidth = (
                this.getLineWidth(stroke, startPoint) +
                this.getLineWidth(stroke, endPoint)
            ) / 2;

            if (distance <= this.radius + lineWidth / 2) {
                return true;
            }
        }

        return false;

    }

    private getDistanceToSegment(
        x: number,
        y: number,
        startX: number,
        startY: number,
        endX: number,
        endY: number
    ): number {

        const deltaX = endX - startX;
        const deltaY = endY - startY;
        const lengthSquared = deltaX * deltaX + deltaY * deltaY;

        if (lengthSquared === 0) {
            return this.getDistance(x, y, startX, startY);
        }

        const projection = Math.max(0, Math.min(1, (
            (x - startX) * deltaX + (y - startY) * deltaY
        ) / lengthSquared));
        const closestX = startX + projection * deltaX;
        const closestY = startY + projection * deltaY;

        return this.getDistance(x, y, closestX, closestY);

    }

    private getDistance(firstX: number, firstY: number, secondX: number, secondY: number): number {

        return Math.hypot(firstX - secondX, firstY - secondY);

    }

    private getLineWidth(stroke: Stroke, point: Point): number {

        const pressure = Math.min(1, Math.max(0.1, point.getPressure()));

        return Math.max(0.5, stroke.getLineWidth() * pressure);

    }

}
