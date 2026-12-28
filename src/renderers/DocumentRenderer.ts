import { Document } from "../document/Document";
import { Stroke } from "../document/Stroke";
import { DocumentImage } from "../document/DocumentImage";
import { TextObject, TEXT_FONT_FAMILY, TEXT_LINE_HEIGHT } from "../document/TextObject";
import { DrawingContext } from "../models/DrawingContext";
import { StrokeRenderer } from "./StrokeRenderer";
import { drawDocumentImage } from "./drawDocumentImage";
import { drawCoordinateAxes, type AxesStyle } from "./drawCoordinateAxes";
import type { CoordinateAxes } from "../document/CoordinateAxes";
import { ALL_RESIZE_HANDLES, getResizeHandlePosition, type SelectionBounds } from "./ResizeHandle";
import { arrowHeadPoints } from "../shapes/ArrowHead";
import type { LineProfile } from "../platform/DeviceProfile";

export type GuideLineType = "none" | "grid" | "rows" | "columns";

export class DocumentRenderer {

    private readonly drawingContext: DrawingContext;
    private readonly document: Document;
    private readonly strokeRenderer: StrokeRenderer;
    private readonly lineProfile: LineProfile;
    private selectedStrokes: Set<Stroke>;
    private selectedImages: Set<DocumentImage>;
    // Kenardan kırpılmakta olan resim: gizlenen kısmı soluk çizilir.
    private cropPreview: DocumentImage | null = null;
    private selectedTexts: Set<TextObject>;
    private selectedAxes: Set<CoordinateAxes>;
    // Koordinat Düzlemi aracı sürüklenirken gösterilen eksen takımı.
    private previewAxes: CoordinateAxes | null;
    // Tek eksen takımı seçiliyken başlangıçtaki (O) yuvarlak tutamaç.
    private originHandle: CoordinateAxes | null = null;
    private selectionBounds: { startX: number; startY: number; endX: number; endY: number } | null;
    private readonly loadedImages: Map<string, HTMLImageElement>;
    private guideLines: GuideLineType;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        lineProfile: LineProfile = "standard"
    ) {

        this.drawingContext = drawingContext;
        this.document = document;
        this.lineProfile = lineProfile;

        this.strokeRenderer = new StrokeRenderer(
            drawingContext
        );
        this.selectedStrokes = new Set();
        this.selectedImages = new Set();
        this.selectedTexts = new Set();
        this.selectedAxes = new Set();
        this.previewAxes = null;
        this.selectionBounds = null;
        this.loadedImages = new Map();
        this.guideLines = "none";

    }

    public setGuideLines(guideLines: GuideLineType): void {

        this.guideLines = guideLines;

    }

    public getGuideLines(): GuideLineType {

        return this.guideLines;

    }

    public render(activeStroke: Stroke | null = null): void {

        this.drawingContext.clear();
        this.applyViewportTransform();
        this.renderGuideLines();

        const page = this.document.getCurrentPage();

        for (const image of page.getImages()) {
            this.renderImage(image);
        }

        // Eksenler resimlerin üstünde, çizgilerin altında: üstüne yazılan grafik eksenleri örter.
        for (const axes of page.getAxes()) {
            drawCoordinateAxes(this.drawingContext.getContext(), axes, this.axesStyle());
        }

        if (this.previewAxes !== null) {
            drawCoordinateAxes(this.drawingContext.getContext(), this.previewAxes, this.axesStyle());
        }

        for (const stroke of page.getStrokes()) {

            this.strokeRenderer.render(stroke);

        }

        for (const text of page.getTexts()) {
            this.renderText(text);
        }

        if (activeStroke !== null) {
            this.strokeRenderer.render(activeStroke);
        }

        for (const stroke of this.selectedStrokes) {
            this.strokeRenderer.renderSelection(stroke);
        }

        for (const image of this.selectedImages) {
            this.renderImageSelection(image);
        }

        for (const text of this.selectedTexts) {
            this.renderTextSelection(text);
        }

        this.renderSelectionBounds();
        this.renderResizeHandles();

    }

    public setSelectedStroke(stroke: Stroke | null): void {

        this.selectedStrokes = stroke === null ? new Set() : new Set([stroke]);

    }

    public setSelectedStrokes(strokes: readonly Stroke[]): void {

        this.selectedStrokes = new Set(strokes);

    }

    public setCropPreview(image: DocumentImage | null): void {

        this.cropPreview = image;

    }

    public setSelectedImages(images: readonly DocumentImage[]): void {

        this.selectedImages = new Set(images);

    }

    public setSelectedTexts(texts: readonly TextObject[]): void {

        this.selectedTexts = new Set(texts);

    }

    public setSelectedAxes(axes: readonly CoordinateAxes[]): void {

        this.selectedAxes = new Set(axes);

    }

    public setOriginHandle(axes: CoordinateAxes | null): void {

        this.originHandle = axes;

    }

    public setPreviewAxes(axes: CoordinateAxes | null): void {

        this.previewAxes = axes;

    }

    /** Eksen çizgisinin kalınlığı: PC'de 2, tahtada uzaktan görünsün diye 3. */
    public axesStyle(): AxesStyle {

        const board = this.lineProfile === "smartboard";

        return { lineWidth: board ? 3 : 2, board };

    }

    public removeSelectedText(text: TextObject): void {

        this.selectedTexts.delete(text);

    }

    public setSelectionBounds(
        startX: number,
        startY: number,
        endX: number,
        endY: number
    ): void {

        this.selectionBounds = { startX, startY, endX, endY };

    }

    public clearSelection(): void {

        this.selectedStrokes.clear();
        this.selectedImages.clear();
        this.selectedTexts.clear();
        this.selectedAxes.clear();
        this.originHandle = null;
        this.selectionBounds = null;

    }

    public clearSelectionBounds(): void {

        this.selectionBounds = null;

    }

    public getSelectionBounds(): SelectionBounds | null {

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        for (const stroke of this.selectedStrokes) {
            for (const point of stroke.getPoints()) {
                minX = Math.min(minX, point.getX());
                minY = Math.min(minY, point.getY());
                maxX = Math.max(maxX, point.getX());
                maxY = Math.max(maxY, point.getY());
            }

            // Ok uçları çizgiden geniştir; kutuya onlar da girer.
            for (const point of arrowHeadPoints(stroke)) {
                minX = Math.min(minX, point.x);
                minY = Math.min(minY, point.y);
                maxX = Math.max(maxX, point.x);
                maxY = Math.max(maxY, point.y);
            }
        }

        for (const image of this.selectedImages) {
            const visible = image.getVisibleRect();
            minX = Math.min(minX, visible.x);
            minY = Math.min(minY, visible.y);
            maxX = Math.max(maxX, visible.x + visible.width);
            maxY = Math.max(maxY, visible.y + visible.height);
        }

        for (const text of this.selectedTexts) {
            const bounds = this.getTextBounds(text);

            minX = Math.min(minX, bounds.minX);
            minY = Math.min(minY, bounds.minY);
            maxX = Math.max(maxX, bounds.maxX);
            maxY = Math.max(maxY, bounds.maxY);
        }

        for (const axes of this.selectedAxes) {
            const bounds = axes.getBounds();

            minX = Math.min(minX, bounds.minX);
            minY = Math.min(minY, bounds.minY);
            maxX = Math.max(maxX, bounds.maxX);
            maxY = Math.max(maxY, bounds.maxY);
        }

        if (minX === Infinity) {
            return null;
        }

        return { minX, minY, maxX, maxY };

    }

    private applyViewportTransform(): void {

        const viewport = this.drawingContext.getViewport();
        const context = this.drawingContext.getContext();
        const pixelRatio = window.devicePixelRatio || 1;
        const scale = viewport.getScale();

        context.setTransform(
            pixelRatio * scale,
            0,
            0,
            pixelRatio * scale,
            pixelRatio * viewport.getOffsetX(),
            pixelRatio * viewport.getOffsetY()
        );

    }

    private renderResizeHandles(): void {

        const bounds = this.getSelectionBounds();

        if (bounds === null) {
            return;
        }

        const context = this.drawingContext.getContext();
        // Seçim çizgileri ekranda sabit kalınlıkta görünsün.
        const unit = 1 / this.drawingContext.getViewport().getScale();
        const handleSize = 6 * unit;

        context.save();
        context.strokeStyle = "#2563eb";
        context.lineWidth = 1.5 * unit;
        context.setLineDash([]);
        context.strokeRect(
            bounds.minX,
            bounds.minY,
            bounds.maxX - bounds.minX,
            bounds.maxY - bounds.minY
        );

        context.fillStyle = "#ffffff";

        for (const handle of ALL_RESIZE_HANDLES) {
            const position = getResizeHandlePosition(handle, bounds);

            context.fillRect(
                position.x - handleSize,
                position.y - handleSize,
                handleSize * 2,
                handleSize * 2
            );
            context.strokeRect(
                position.x - handleSize,
                position.y - handleSize,
                handleSize * 2,
                handleSize * 2
            );
        }

        // Başlangıç tutamacı: dolu mavi daire, beyaz kenarlı (kare tutamaçlardan ayrılsın).
        if (this.originHandle !== null) {
            context.beginPath();
            context.arc(
                this.originHandle.getOriginX(),
                this.originHandle.getOriginY(),
                (handleSize + 1.5 * unit),
                0,
                Math.PI * 2
            );
            context.fillStyle = "#2563eb";
            context.fill();
            context.strokeStyle = "#ffffff";
            context.lineWidth = 2 * unit;
            context.stroke();
        }

        context.restore();

    }

    private renderSelectionBounds(): void {

        if (this.selectionBounds === null) {
            return;
        }

        const { startX, startY, endX, endY } = this.selectionBounds;
        const context = this.drawingContext.getContext();
        const unit = 1 / this.drawingContext.getViewport().getScale();

        context.save();
        context.strokeStyle = "#2563eb";
        context.fillStyle = "rgb(37 99 235 / 8%)";
        context.lineWidth = 1 * unit;
        context.setLineDash([5 * unit, 5 * unit]);
        context.fillRect(startX, startY, endX - startX, endY - startY);
        context.strokeRect(startX, startY, endX - startX, endY - startY);
        context.restore();

    }

    private renderGuideLines(): void {

        const type = this.guideLines;

        if (type === "none") {
            return;
        }

        const context = this.drawingContext.getContext();
        const viewport = this.drawingContext.getViewport();
        const unit = 1 / viewport.getScale();
        const width = this.drawingContext.getCssWidth();
        const height = this.drawingContext.getCssHeight();
        const spacing = 50;

        context.save();
        // Tahtada uzaktan görülebilecek kontrast; kalınlık zoom ile incelmez.
        const board = this.lineProfile === "smartboard";
        context.strokeStyle = board ? "#94a3b8" : "#d1d5db";
        context.lineWidth = (board ? 2 : 1) * unit;
        context.setLineDash([]);
        context.beginPath();

        const drawVerticals = type === "grid" || type === "columns";
        const drawHorizontals = type === "grid" || type === "rows";

        // Görünür dünya alanını kapla.
        const minWorldX = viewport.screenToWorldX(0);
        const maxWorldX = viewport.screenToWorldX(width);
        const minWorldY = viewport.screenToWorldY(0);
        const maxWorldY = viewport.screenToWorldY(height);

        if (drawVerticals) {
            for (let x = Math.floor(minWorldX / spacing) * spacing; x <= maxWorldX; x += spacing) {
                context.moveTo(x, minWorldY);
                context.lineTo(x, maxWorldY);
            }
        }

        if (drawHorizontals) {
            for (let y = Math.floor(minWorldY / spacing) * spacing; y <= maxWorldY; y += spacing) {
                context.moveTo(minWorldX, y);
                context.lineTo(maxWorldX, y);
            }
        }

        context.stroke();
        context.restore();

    }

    private renderImage(documentImage: DocumentImage): void {

        const source = documentImage.getDataUrl();
        let image = this.loadedImages.get(source);

        if (image === undefined) {
            image = new Image();
            image.addEventListener("load", () => this.render(), { once: true });
            image.src = source;
            this.loadedImages.set(source, image);
        }

        if (!image.complete || image.naturalWidth === 0) {
            return;
        }

        drawDocumentImage(this.drawingContext.getContext(), image, documentImage, documentImage === this.cropPreview);

    }

    private renderImageSelection(documentImage: DocumentImage): void {

        const context = this.drawingContext.getContext();
        const unit = 1 / this.drawingContext.getViewport().getScale();

        context.save();
        context.strokeStyle = "#2563eb";
        context.lineWidth = 2 * unit;
        context.setLineDash([6 * unit, 6 * unit]);
        const visible = documentImage.getVisibleRect();
        context.strokeRect(
            visible.x - 3 * unit,
            visible.y - 3 * unit,
            visible.width + 6 * unit,
            visible.height + 6 * unit
        );
        context.restore();

    }

    public measureText(text: string, fontSize: number): { width: number; height: number } {

        const context = this.drawingContext.getContext();
        const lines = text.split("\n");

        context.save();
        context.font = `${fontSize}px ${TEXT_FONT_FAMILY}`;

        let width = 0;

        for (const line of lines) {
            width = Math.max(width, context.measureText(line).width);
        }

        context.restore();

        return {
            width,
            height: lines.length * fontSize * TEXT_LINE_HEIGHT
        };

    }

    public getTextBounds(text: TextObject): SelectionBounds {

        return text.getBounds((content, fontSize) => this.measureText(content, fontSize));

    }

    private renderText(text: TextObject): void {

        const context = this.drawingContext.getContext();
        const fontSize = text.getFontSize() * text.getScale();
        const lineHeight = fontSize * TEXT_LINE_HEIGHT;
        const lines = text.getText().split("\n");
        const blockHeight = lines.length * lineHeight;
        const topY = text.getY() - blockHeight / 2;

        context.save();
        context.font = `${fontSize}px ${TEXT_FONT_FAMILY}`;
        context.fillStyle = text.getColor();
        context.textBaseline = "top";

        for (let index = 0; index < lines.length; index++) {
            context.fillText(
                lines[index],
                text.getX(),
                topY + index * lineHeight
            );
        }

        context.restore();

    }

    private renderTextSelection(text: TextObject): void {

        const bounds = this.getTextBounds(text);
        const context = this.drawingContext.getContext();
        const unit = 1 / this.drawingContext.getViewport().getScale();

        context.save();
        context.strokeStyle = "#2563eb";
        context.lineWidth = 2 * unit;
        context.setLineDash([6 * unit, 6 * unit]);
        context.strokeRect(
            bounds.minX - 3 * unit,
            bounds.minY - 3 * unit,
            bounds.maxX - bounds.minX + 6 * unit,
            bounds.maxY - bounds.minY + 6 * unit
        );
        context.restore();

    }

}
