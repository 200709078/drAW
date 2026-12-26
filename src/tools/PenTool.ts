import { Tool } from "./Tool";
import { DrawingContext } from "../models/DrawingContext";

import { Document } from "../document/Document";
import { Stroke } from "../document/Stroke";
import { Point } from "../document/Point";

import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { HistoryManager } from "../core/HistoryManager";

export class PenTool extends Tool {

    private static readonly CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath fill='%23111827' d='m5 27 3-8L23 4l5 5-15 15z'/%3E%3Cpath fill='%23fff' d='m21.6 5.4 5 5-1.7 1.7-5-5z'/%3E%3Cpath fill='%232563eb' d='m5 27 3-8 5 5z'/%3E%3C/svg%3E\") 5 27, crosshair";

    protected readonly document: Document;
    protected readonly renderer: DocumentRenderer;
    protected readonly history: HistoryManager;

    private currentStroke: Stroke | null;
    private activePointerId: number | null;
    private color: string;
    private lineWidth: number;
    private readonly opacity: number;
    private readonly lineWidthMultiplier: number;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        opacity: number = 1,
        lineWidthMultiplier: number = 1
    ) {

        super(drawingContext);

        this.document = document;
        this.renderer = renderer;
        this.history = history;

        this.currentStroke = null;
        this.activePointerId = null;
        this.color = "#ff0000";
        this.lineWidth = 6;
        this.opacity = opacity;
        this.lineWidthMultiplier = lineWidthMultiplier;

    }

    public override activate(): void {

        this.canvas.style.cursor = PenTool.CURSOR;

    }

    public override deactivate(): void {

        this.currentStroke = null;
        this.activePointerId = null;
        this.history.discard();

    }

    private effectiveLineWidth(): number {

        return this.lineWidth * this.lineWidthMultiplier;

    }

    public override onPointerDown(event: PointerEvent): void {

        // Çizim sürerken ikinci parmağı yok say.
        if (this.currentStroke !== null) {
            return;
        }

        this.activePointerId = event.pointerId;
        this.history.begin();

        this.currentStroke = new Stroke(
            this.color,
            this.effectiveLineWidth(),
            this.opacity
        );

        this.currentStroke.addPoint(
            new Point(
                this.worldX(event),
                this.worldY(event),
                this.getPressure(event)
            )
        );

    }

    public override onPointerMove(event: PointerEvent): void {

        if (this.currentStroke === null) {
            return;
        }

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.appendPointerPoint(event);
        this.renderer.render(this.currentStroke);

    }

    public override onPointerUp(event: PointerEvent): void {

        if (this.currentStroke === null) {
            return;
        }

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.appendPointerPoint(event);

        const stroke = this.currentStroke;
        this.currentStroke = null;
        this.activePointerId = null;

        // Sihirli Kalem dokunuşu bekletebilir (çift dokunuşla ok ucu); o zaman çizgiyi kendisi yerleştirir.
        if (this.holdStroke(stroke)) {
            this.renderer.render();

            return;
        }

        this.document
            .getCurrentPage()
            .addStroke(stroke);

        this.history.commit();
        this.strokeFinished(stroke);

        this.renderer.render();

    }

    public override cancel(): void {

        this.currentStroke = null;
        this.activePointerId = null;
        this.history.discard();
        this.renderer.render();

    }

    /** Çizim sürüyor mu (kalem/parmak basılı). */
    protected isDrawing(): boolean {

        return this.currentStroke !== null;

    }

    /**
     * Kalem kalkınca, çizgi sayfaya eklenmeden önce: true dönerse çizgi eklenmez ve açık geçmiş adımını çağıran kapatır
     * (`history.discard`). Normal kalem ve fosforlu kalem hiçbirini tutmaz.
     */
    protected holdStroke(_stroke: Stroke): boolean {

        return false;

    }

    /** Çizgi sayfaya eklenip geçmişe yazıldıktan sonra (Sihirli Kalem şekle çevirir). */
    protected strokeFinished(_stroke: Stroke): void {

        // Normal kalem ve fosforlu kalem bir şey yapmaz.

    }

    public setColor(color: string): void {

        this.color = color;

    }

    public getColor(): string {

        return this.color;

    }

    public setLineWidth(lineWidth: number): void {

        if (Number.isFinite(lineWidth) && lineWidth > 0) {
            this.lineWidth = lineWidth;
        }

    }

    public getLineWidth(): number {

        return this.lineWidth;

    }

    private appendPointerPoint(event: PointerEvent): void {

        if (this.currentStroke === null) {
            return;
        }

        // Dokunmatik/kalem girişinde tarama arası örnekleri de işle,
        // hızlı hareketlerde çizgi daha düzgün olur.
        const coalesced = event.pointerType !== "mouse" &&
            typeof event.getCoalescedEvents === "function"
            ? event.getCoalescedEvents()
            : [];

        if (coalesced.length === 0) {
            this.currentStroke.addPoint(
                new Point(
                    this.worldX(event),
                    this.worldY(event),
                    this.getPressure(event)
                )
            );

            return;
        }

        const viewport = this.drawingContext.getViewport();
        const rect = this.canvas.getBoundingClientRect();

        for (const coalescedEvent of coalesced) {
            this.currentStroke.addPoint(
                new Point(
                    viewport.screenToWorldX(coalescedEvent.clientX - rect.left),
                    viewport.screenToWorldY(coalescedEvent.clientY - rect.top),
                    this.getPressure(coalescedEvent)
                )
            );
        }

    }

    private getPressure(event: PointerEvent): number {

        return event.pointerType === "mouse" ? 1 : event.pressure;

    }

}
