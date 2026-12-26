import { Document } from "../document/Document";
import { Point } from "../document/Point";
import { Stroke } from "../document/Stroke";
import { DocumentImage, type ImageCrop } from "../document/DocumentImage";
import { TextObject } from "../document/TextObject";
import { CoordinateAxes, snapToAxesGrid, type AxesExtent } from "../document/CoordinateAxes";
import { updateAxesPreference } from "../shapes/AxesPreferences";
import { arrowHeadPoints, distanceToArrowHeads } from "../shapes/ArrowHead";
import { expandShapeGroups, shapeGroup } from "../shapes/ShapeCompanions";
import { DrawingContext } from "../models/DrawingContext";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { Tool } from "./Tool";
import { HistoryManager } from "../core/HistoryManager";
import { openTextEditor, closeTextEditor } from "../ui/TextEditor";
import {
    ALL_RESIZE_HANDLES,
    getResizeCursor,
    getResizeHandlePosition,
    type ResizeHandle,
    type SelectionBounds
} from "../renderers/ResizeHandle";
import { getTitlebarOffset } from "../ui/TitleBar";

type SelectableObject = Stroke | DocumentImage | TextObject | CoordinateAxes;
type CornerHandle = "topLeft" | "bottomRight" | "bottomLeft";
type EdgeHandle = "top" | "right" | "bottom" | "left";

function isEdgeHandle(handle: ResizeHandle): handle is EdgeHandle {

    return handle === "top" || handle === "right" || handle === "bottom" || handle === "left";

}

export type PhotoNavigator = {
    isLinkedHolder: (candidate: unknown) => boolean;
    canStepPhoto: (direction: 1 | -1) => boolean;
    requestStepPhoto: (direction: 1 | -1) => void;
};

type ResizeOriginals = {
    strokes: Point[][];
    images: Array<{ x: number; y: number; width: number; height: number; crop: ImageCrop }>;
    texts: Array<{ x: number; y: number; scale: number }>;
    axes: Array<{ originX: number; originY: number; unit: number; extent: AxesExtent }>;
};

type AxesOption = "quadrant" | "axes" | "numbers" | "grid";
type LineEnd = "start" | "end";

// Ok ucu düğmesinin simgesi: sağı gösteren dolu ok; düğmede çizginin o ucunun yönüne döndürülür.
const ARROW_OPTION_ICON = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
    ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    `<path d="M3 12h12"/><path d="M21 12 13 7v10z" fill="currentColor"/>`,
    `</svg>`
].join("");

const AXES_OPTION_ICONS: Record<AxesOption, string> = {
    // Dört bölge / I. bölge: I. bölgenin köşesi.
    quadrant: [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<path d="M5 20V3"/><path d="m2 6 3-3 3 3"/><path d="M5 20h16"/><path d="m18 17 3 3-3 3"/>`,
        `</svg>`
    ].join(""),
    // Eksenleri göster / gizle: iki ucu oklu eksenler (aracın simgesi).
    axes: [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<path d="M12 3v18"/><path d="m9 6 3-3 3 3"/><path d="m9 18 3 3 3-3"/><path d="M3 12h18"/>`,
        `<path d="m6 9-3 3 3 3"/><path d="m18 9 3 3-3 3"/>`,
        `</svg>`
    ].join(""),
    // Sayılar: aralıklı "1  2" (kullanıcı isteği, 2026-12-25; eskisi "1 2 |" gibi okunuyordu).
    numbers: [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<path d="M2 7.5 6 4v16"/><path d="M14 8a4 4 0 0 1 8 0c0 4-8 6-8 12h8"/>`,
        `</svg>`
    ].join(""),
    grid: [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>`,
        `<path d="M9 3v18"/><path d="M15 3v18"/>`,
        `</svg>`
    ].join("")
};


const BORDER_GRAB_TOLERANCE = 8;
const TOUCH_BORDER_GRAB_TOLERANCE = 24;
const HANDLE_HIT_RADIUS = 10;
const TOUCH_HANDLE_HIT_RADIUS = 28;
// Kenardan kırpmada resmin en az görünür kalan eni/boyu (ekran pikseli).
const MIN_CROP_VISIBLE = 20;
const TOUCH_DRAG_THRESHOLD = 4;
const TOUCH_SMOOTHING_FACTOR = 0.6;

export class SelectionTool extends Tool {

    private static readonly ICON_PHOTO_PREV = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<polygon points="19 20 9 12 19 4 19 20"/>`,
        `<line x1="5" x2="5" y1="19" y2="5"/>`,
        `</svg>`
    ].join("");

    private static readonly ICON_PHOTO_NEXT = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"`,
        ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
        `<polygon points="5 4 15 12 5 20 5 4"/>`,
        `<line x1="19" x2="19" y1="5" y2="19"/>`,
        `</svg>`
    ].join("");

    private readonly document: Document;
    private readonly renderer: DocumentRenderer;
    private readonly history: HistoryManager;
    private readonly selectedStrokes: Set<Stroke>;
    private readonly selectedImages: Set<DocumentImage>;
    private readonly selectedTexts: Set<TextObject>;
    private readonly selectedAxes: Set<CoordinateAxes>;
    // Tek eksen takımı taşınırken başlangıcı kare köşelerine oturur: taşımanın başındaki başlangıç noktası.
    private axesDragOrigin: { x: number; y: number } | null = null;
    // Tek eksen takımı seçiliyken tutamaçlar: kenarlar ekseni birim birim uzatır, köşeler orantılı büyütür.
    private resizeAxes: CoordinateAxes | null = null;
    private axesButtons: Map<AxesOption, HTMLButtonElement> | null = null;
    // Tek şekil çizgisi seçiliyken "Başta ok" / "Sonda ok" (kullanıcı kararı 2026-12-26).
    private arrowButtons: Map<LineEnd, HTMLButtonElement> | null = null;
    // Başlangıç (O) tutamacı sürüklenirken: dış çerçeve yerinde kalır, O birim birim kayar (kullanıcı kararı 2026-12-25).
    private originDrag: {
        axes: CoordinateAxes;
        originX: number;
        originY: number;
        extent: AxesExtent;
    } | null = null;
    private isDragging: boolean;
    private isSelecting: boolean;
    private isAdditiveSelection: boolean;
    private isResizing: boolean;
    // Tek resim seçiliyken kenar tutamacı resmi boyutlandırmaz, o kenardan kırpar (kullanıcı isteği 2026-12-21).
    private cropImage: DocumentImage | null = null;
    private activeHandle: ResizeHandle | null;
    private resizeBounds: SelectionBounds | null;
    private resizeOriginals: ResizeOriginals | null;
    private startX: number;
    private startY: number;
    private lastX: number;
    private lastY: number;
    private deleteButton: HTMLButtonElement | null;
    private prevPhotoButton: HTMLButtonElement | null;
    private nextPhotoButton: HTMLButtonElement | null;
    private photoNavigator: PhotoNavigator | null;
    private lastTextClick: TextObject | null;
    private lastTextClickTime: number;
    private lastTextClickX: number = 0;
    private lastTextClickY: number = 0;
    private activePointerId: number | null;
    private activePointerType: string | null;
    private dragThresholdPassed: boolean;
    private smoothX: number;
    private smoothY: number;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager
    ) {

        super(drawingContext);

        this.document = document;
        this.renderer = renderer;
        this.history = history;
        this.selectedStrokes = new Set();
        this.selectedImages = new Set();
        this.selectedTexts = new Set();
        this.selectedAxes = new Set();
        this.isDragging = false;
        this.isSelecting = false;
        this.isAdditiveSelection = false;
        this.isResizing = false;
        this.activeHandle = null;
        this.resizeBounds = null;
        this.resizeOriginals = null;
        this.startX = 0;
        this.startY = 0;
        this.lastX = 0;
        this.lastY = 0;
        this.deleteButton = null;
        this.prevPhotoButton = null;
        this.nextPhotoButton = null;
        this.photoNavigator = null;
        this.lastTextClick = null;
        this.lastTextClickTime = 0;
        this.activePointerId = null;
        this.activePointerType = null;
        this.dragThresholdPassed = false;
        this.smoothX = 0;
        this.smoothY = 0;

    }

    public override activate(): void {

        this.canvas.style.cursor = "default";
        this.canvas.addEventListener("mousemove", this.handleHover);
        this.canvas.addEventListener("mouseleave", this.handleCanvasLeave);
        window.addEventListener("keydown", this.handleKeyDown);
        this.drawingContext.getViewport().addChangeListener(this.handleViewportChange);

    }

    public override deactivate(): void {

        this.canvas.removeEventListener("mousemove", this.handleHover);
        this.canvas.removeEventListener("mouseleave", this.handleCanvasLeave);
        window.removeEventListener("keydown", this.handleKeyDown);
        this.drawingContext.getViewport().removeChangeListener(this.handleViewportChange);
        this.canvas.style.cursor = "";
        this.canvas.title = "";
        this.cancel();
        this.removeDeleteButton();

    }

    private readonly handleViewportChange = (): void => {

        this.updateDeleteButton();

    };

    private readonly handleKeyDown = (event: KeyboardEvent): void => {

        if (event.key !== "Delete" && event.key !== "Backspace") {
            return;
        }

        const target = event.target as HTMLElement | null;

        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
            return;
        }

        event.preventDefault();
        this.deleteSelection();

    };

    public deleteSelection(): void {

        if (this.selectionCount() === 0) {
            return;
        }

        const page = this.document.getCurrentPage();

        this.history.begin();

        for (const axes of this.selectedAxes) {
            page.removeAxes(axes);
        }

        for (const stroke of this.selectedStrokes) {
            page.removeStroke(stroke);
        }
        for (const image of this.selectedImages) {
            page.removeImage(image);
        }
        for (const text of this.selectedTexts) {
            page.removeText(text);
            text.setSelected(false);
        }

        this.history.commit();
        this.clearSelection();

    }

    private readonly handleCanvasLeave = (): void => {

        this.canvas.title = "";

    };

    private readonly handleHover = (event: MouseEvent): void => {

        if (this.isResizing || this.originDrag !== null) {
            this.canvas.title = "Basılı tutarak sürükleyin.";
            this.canvas.style.cursor = this.activeHandle !== null ?
                getResizeCursor(this.activeHandle) : "move";

            return;
        }

        if (this.isDragging || this.isSelecting) {
            this.canvas.title = "";
            this.canvas.style.cursor = "move";

            return;
        }

        const worldX = this.worldX(event);
        const worldY = this.worldY(event);
        const unit = 1 / this.drawingContext.getViewport().getScale();
        if (this.originHandleAt(worldX, worldY, HANDLE_HIT_RADIUS * unit) !== null) {
            this.canvas.title = "Başlangıç noktasını taşımak için basılı tutarak sürükleyin.";
            this.canvas.style.cursor = "move";

            return;
        }

        const handle = this.getHandleAt(worldX, worldY, HANDLE_HIT_RADIUS * unit);

        if (handle !== null) {
            this.canvas.title = "Basılı tutarak sürükleyin.";
            this.canvas.style.cursor = getResizeCursor(handle);

            return;
        }

        if (this.isPointOnSelectionBorder(
            worldX,
            worldY,
            BORDER_GRAB_TOLERANCE * unit
        )) {
            this.canvas.title = "Basılı tutarak sürükleyin.";
            this.canvas.style.cursor = "move";

            return;
        }

        this.canvas.title = this.selectedTexts.size > 0 &&
            this.isPointInsideSelectionBounds(worldX, worldY)
            ? "Düzenlemek için çift tıklayın."
            : "";
        this.canvas.style.cursor = "default";

    };

    public override onPointerDown(event: PointerEvent): void {

        // Devam eden bir hareket varken ikinci parmağı yok say.
        if (this.activePointerId !== null) {
            return;
        }

        this.activePointerId = event.pointerId;
        this.activePointerType = event.pointerType;
        this.dragThresholdPassed = false;

        const worldStartX = this.worldX(event);
        const worldStartY = this.worldY(event);
        this.smoothX = worldStartX;
        this.smoothY = worldStartY;

        const isTouch = event.pointerType === "touch";
        const unit = 1 / this.drawingContext.getViewport().getScale();
        const grabTolerance = (isTouch ? TOUCH_BORDER_GRAB_TOLERANCE : BORDER_GRAB_TOLERANCE) * unit;
        const handleRadius = (isTouch ? TOUCH_HANDLE_HIT_RADIUS : HANDLE_HIT_RADIUS) * unit;

        this.history.begin();

        this.startX = worldStartX;
        this.startY = worldStartY;
        this.lastX = worldStartX;
        this.lastY = worldStartY;
        this.isAdditiveSelection = event.shiftKey || event.ctrlKey || event.metaKey;

        const selectedObject = this.findObjectAt(worldStartX, worldStartY, unit);

        if (this.isDoubleClickOnText(selectedObject, event)) {
            this.clearSelectedObjects();
            this.addObject(selectedObject);
            this.updateRendererSelection();
            this.renderer.render();
            this.editText(selectedObject);

            return;
        }

        const originAxes = this.isAdditiveSelection ? null : this.originHandleAt(this.startX, this.startY, handleRadius);

        if (originAxes !== null) {
            this.originDrag = {
                axes: originAxes,
                originX: originAxes.getOriginX(),
                originY: originAxes.getOriginY(),
                extent: originAxes.getExtent()
            };
            this.renderer.render();

            return;
        }

        const handle = this.getHandleAt(this.startX, this.startY, handleRadius);

        if (handle !== null && !this.isAdditiveSelection) {
            this.startResize(handle);
            this.renderer.render();
            this.updateDeleteButton();

            return;
        }

        if (this.isPointOnSelectionBorder(this.startX, this.startY, grabTolerance) &&
            !this.isAdditiveSelection) {
            this.isDragging = true;
            this.isSelecting = false;
            const axes = this.singleSelectedAxes();
            this.axesDragOrigin = axes === null ? null : { x: axes.getOriginX(), y: axes.getOriginY() };
            this.updateRendererSelection();
            this.renderer.render();

            return;
        }

        this.isSelecting = selectedObject === null;
        this.isDragging = false;

        if (selectedObject !== null) {
            if (this.isAdditiveSelection) {
                if (this.isObjectSelected(selectedObject)) {
                    this.removeObject(selectedObject);
                    this.isDragging = false;
                } else {
                    this.addObject(selectedObject);
                }
            } else if (!this.isObjectSelected(selectedObject)) {
                this.clearSelectedObjects();
                this.addObject(selectedObject);
            }
        } else if (!this.isAdditiveSelection) {
            this.clearSelectedObjects();
        }

        this.updateRendererSelection();

        if (this.isSelecting) {
            this.renderer.setSelectionBounds(this.startX, this.startY, this.startX, this.startY);
        }

        this.renderer.render();

    }

    public override onPointerMove(event: PointerEvent): void {

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        const worldMoveX = this.worldX(event);
        const worldMoveY = this.worldY(event);

        if (this.isSelecting) {
            this.renderer.setSelectionBounds(this.startX, this.startY, worldMoveX, worldMoveY);
            this.renderer.render();

            return;
        }

        if (this.originDrag !== null) {
            this.moveOrigin(worldMoveX, worldMoveY);

            return;
        }

        if (this.isResizing) {
            if (this.activePointerType === "touch") {
                this.smoothX += TOUCH_SMOOTHING_FACTOR * (worldMoveX - this.smoothX);
                this.smoothY += TOUCH_SMOOTHING_FACTOR * (worldMoveY - this.smoothY);
                this.resizeFromPointer(this.smoothX, this.smoothY);
            } else {
                this.resizeFromPointer(worldMoveX, worldMoveY);
            }

            return;
        }

        if (!this.isDragging) {
            return;
        }

        if (this.activePointerType === "touch" && !this.dragThresholdPassed) {
            const threshold = TOUCH_DRAG_THRESHOLD / this.drawingContext.getViewport().getScale();

            if (Math.hypot(worldMoveX - this.startX, worldMoveY - this.startY) < threshold) {
                return;
            }

            this.dragThresholdPassed = true;
            this.lastX = worldMoveX;
            this.lastY = worldMoveY;
            this.smoothX = worldMoveX;
            this.smoothY = worldMoveY;

            return;
        }

        let deltaX: number;
        let deltaY: number;

        if (this.activePointerType === "touch") {
            this.smoothX += TOUCH_SMOOTHING_FACTOR * (worldMoveX - this.smoothX);
            this.smoothY += TOUCH_SMOOTHING_FACTOR * (worldMoveY - this.smoothY);
            deltaX = this.smoothX - this.lastX;
            deltaY = this.smoothY - this.lastY;
            this.lastX = this.smoothX;
            this.lastY = this.smoothY;
        } else {
            deltaX = worldMoveX - this.lastX;
            deltaY = worldMoveY - this.lastY;
            this.lastX = worldMoveX;
            this.lastY = worldMoveY;
        }

        for (const stroke of this.selectedStrokes) {
            stroke.translate(deltaX, deltaY);
        }
        for (const image of this.selectedImages) {
            image.translate(deltaX, deltaY);
        }
        for (const text of this.selectedTexts) {
            text.translate(deltaX, deltaY);
        }

        const singleAxes = this.singleSelectedAxes();

        if (singleAxes !== null && this.axesDragOrigin !== null) {
            // Yalnız eksen takımı taşınıyorsa başlangıcı kare köşelerine oturur.
            singleAxes.setOrigin(
                snapToAxesGrid(this.axesDragOrigin.x + this.lastX - this.startX),
                snapToAxesGrid(this.axesDragOrigin.y + this.lastY - this.startY)
            );
        } else {
            for (const axes of this.selectedAxes) {
                axes.translate(deltaX, deltaY);
            }
        }

        this.renderer.render();
        this.updateDeleteButton();

    }

    public override onPointerCancel(event: PointerEvent): void {

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.interruptGesture();

    }

    public override interruptGesture(): void {

        this.activePointerId = null;
        this.activePointerType = null;

        // Hareketi bitir ama seçimi koru.
        this.isDragging = false;
        this.isSelecting = false;
        this.isResizing = false;
        this.activeHandle = null;
        this.resizeBounds = null;
        this.resizeOriginals = null;
        this.resizeAxes = null;
        this.axesDragOrigin = null;
        this.originDrag = null;
        this.endCrop();
        this.renderer.clearSelectionBounds();
        this.history.commit();
        this.updateRendererSelection();
        this.renderer.render();

    }

    public override onPointerUp(event: PointerEvent): void {

        if (this.activePointerId !== null && event.pointerId !== this.activePointerId) {
            return;
        }

        this.activePointerId = null;
        this.activePointerType = null;

        if (this.isDragging || this.isResizing) {
            this.lastTextClick = null;
        }

        if (this.originDrag !== null) {
            this.moveOrigin(this.worldX(event), this.worldY(event));
            this.originDrag = null;
            this.lastTextClick = null;
            this.history.commit();

            return;
        }

        if (this.isResizing) {
            // Hareket yumuşatılsa da son boyut, parmağın bırakıldığı konuma ulaşmalı.
            this.resizeFromPointer(this.worldX(event), this.worldY(event));
            this.isResizing = false;
            this.activeHandle = null;
            this.resizeBounds = null;
            this.resizeOriginals = null;
            this.resizeAxes = null;
            this.endCrop();
            this.history.commit();

            return;
        }

        if (this.isSelecting) {
            this.selectObjectsInBounds(this.worldX(event), this.worldY(event));
            this.renderer.clearSelectionBounds();
            this.updateRendererSelection();
            this.renderer.render();
        } else {
            this.onPointerMove(event);
        }

        this.isDragging = false;
        this.isSelecting = false;
        this.axesDragOrigin = null;
        this.history.commit();

    }

    public override cancel(): void {

        this.lastTextClick = null;
        this.activePointerId = null;
        this.activePointerType = null;
        this.isDragging = false;
        this.isSelecting = false;
        this.isResizing = false;
        this.activeHandle = null;
        this.resizeBounds = null;
        this.resizeOriginals = null;
        this.resizeAxes = null;
        this.axesDragOrigin = null;
        this.originDrag = null;
        this.endCrop();
        closeTextEditor();
        this.history.commit();
        this.clearSelection();

    }

    // Android geri tuşu: seçili nesne varsa seçimi kaldırır; yoksa false.
    public dropSelection(): boolean {

        if (this.selectionCount() === 0) {
            return false;
        }

        this.cancel();

        return true;

    }

    private clearSelection(): void {

        this.selectedStrokes.clear();
        this.selectedImages.clear();
        this.selectedAxes.clear();
        for (const text of this.selectedTexts) {
            text.setSelected(false);
        }
        this.selectedTexts.clear();
        this.renderer.clearSelection();
        this.renderer.render();
        this.updateDeleteButton();

    }

    private getHandleAt(x: number, y: number, hitRadius: number = HANDLE_HIT_RADIUS): ResizeHandle | null {

        const bounds = this.renderer.getSelectionBounds();

        if (bounds === null) {
            return null;
        }

        for (const handle of ALL_RESIZE_HANDLES) {
            const position = getResizeHandlePosition(handle, bounds);

            if (Math.hypot(x - position.x, y - position.y) <= hitRadius) {
                return handle;
            }
        }

        return null;

    }

    private isPointInsideSelectionBounds(x: number, y: number): boolean {

        const bounds = this.renderer.getSelectionBounds();

        if (bounds === null) {
            return false;
        }

        return x >= bounds.minX && x <= bounds.maxX &&
            y >= bounds.minY && y <= bounds.maxY;

    }

    private isPointOnSelectionBorder(
        x: number,
        y: number,
        tolerance: number
    ): boolean {

        const bounds = this.renderer.getSelectionBounds();

        if (bounds === null) {
            return false;
        }

        const nearLeft = Math.abs(x - bounds.minX) <= tolerance;
        const nearRight = Math.abs(x - bounds.maxX) <= tolerance;
        const nearTop = Math.abs(y - bounds.minY) <= tolerance;
        const nearBottom = Math.abs(y - bounds.maxY) <= tolerance;

        const withinHorizontalSpan = x >= bounds.minX - tolerance && x <= bounds.maxX + tolerance;
        const withinVerticalSpan = y >= bounds.minY - tolerance && y <= bounds.maxY + tolerance;

        return (nearLeft || nearRight) && withinVerticalSpan ||
            (nearTop || nearBottom) && withinHorizontalSpan;

    }

    private startResize(handle: ResizeHandle): void {

        const bounds = this.renderer.getSelectionBounds();

        if (bounds === null) {
            return;
        }

        this.isResizing = true;
        this.activeHandle = handle;
        this.resizeBounds = bounds;
        this.resizeOriginals = this.captureResizeOriginals();
        this.resizeAxes = this.singleSelectedAxes();
        this.cropImage = isEdgeHandle(handle) ? this.singleSelectedImage() : null;
        this.renderer.setCropPreview(this.cropImage);

    }

    private captureResizeOriginals(): ResizeOriginals {

        return {
            strokes: [...this.selectedStrokes].map((stroke) => {
                return stroke.getPoints().map((point) => new Point(
                    point.getX(),
                    point.getY(),
                    point.getPressure(),
                    point.getTimestamp()
                ));
            }),
            images: [...this.selectedImages].map((image) => ({
                x: image.getX(),
                y: image.getY(),
                width: image.getWidth(),
                height: image.getHeight(),
                crop: image.getCrop()
            })),
            texts: [...this.selectedTexts].map((text) => ({
                x: text.getX(),
                y: text.getY(),
                scale: text.getScale()
            })),
            axes: [...this.selectedAxes].map((axes) => ({
                originX: axes.getOriginX(),
                originY: axes.getOriginY(),
                unit: axes.getUnit(),
                extent: axes.getExtent()
            }))
        };

    }

    private resizeFromPointer(pointerX: number, pointerY: number): void {

        if (this.activeHandle === null || this.resizeBounds === null) {
            return;
        }

        // Tutma alanının kenarına dokunmak, nesneyi tutamacın merkezine sıçratmamalı.
        const handlePosition = getResizeHandlePosition(this.activeHandle, this.resizeBounds);
        const targetX = handlePosition.x + pointerX - this.startX;
        const targetY = handlePosition.y + pointerY - this.startY;

        if (this.resizeAxes !== null) {
            this.applyAxesResize(this.resizeAxes, targetX, targetY);
        } else if (this.cropImage !== null) {
            this.applyCrop(this.cropImage, targetX, targetY);
        } else {
            this.applyResize(targetX, targetY);
        }

    }

    /**
     * Kenar tutamacı tek resmi kırpar: çerçeve ve fotoğrafın ölçeği yerinde kalır, yalnız o kenarın gizlenen payı
     * değişir. Pencere çerçevenin dışına açılmaz (tutamaç orada durur) ve resim en az MIN_CROP_VISIBLE kalır.
     */
    private applyCrop(image: DocumentImage, pointerX: number, pointerY: number): void {

        if (this.activeHandle === null || this.resizeOriginals === null) {
            return;
        }

        const original = this.resizeOriginals.images[0];
        const crop = { ...original.crop };
        const minimum = MIN_CROP_VISIBLE / this.drawingContext.getViewport().getScale();
        const left = original.x;
        const top = original.y;
        const right = original.x + original.width;
        const bottom = original.y + original.height;
        const visibleLeft = left + original.width * crop.left;
        const visibleTop = top + original.height * crop.top;
        const visibleRight = right - original.width * crop.right;
        const visibleBottom = bottom - original.height * crop.bottom;
        // Zaten en küçükten dar bir resim daha fazla kırpılmaz ama geri açılabilir.
        const minWidth = Math.min(minimum, visibleRight - visibleLeft);
        const minHeight = Math.min(minimum, visibleBottom - visibleTop);
        const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

        switch (this.activeHandle) {
            case "top":
                crop.top = (clamp(pointerY, top, visibleBottom - minHeight) - top) / original.height;
                break;
            case "bottom":
                crop.bottom = (bottom - clamp(pointerY, visibleTop + minHeight, bottom)) / original.height;
                break;
            case "left":
                crop.left = (clamp(pointerX, left, visibleRight - minWidth) - left) / original.width;
                break;
            case "right":
                crop.right = (right - clamp(pointerX, visibleLeft + minWidth, right)) / original.width;
                break;
            default:
                return;
        }

        image.setCrop(crop);
        this.renderer.render();
        this.updateDeleteButton();

    }

    private singleSelectedImage(): DocumentImage | null {

        return this.selectedImages.size === 1 && this.selectionCount() === 1
            ? [...this.selectedImages][0]
            : null;

    }

    private singleSelectedAxes(): CoordinateAxes | null {

        return this.selectedAxes.size === 1 && this.selectionCount() === 1
            ? [...this.selectedAxes][0]
            : null;

    }

    private selectionCount(): number {

        return this.selectedStrokes.size + this.selectedImages.size + this.selectedTexts.size + this.selectedAxes.size;

    }

    /** Başlangıç tutamacı yalnız tek eksen takımı seçiliyken ve eksenler görünürken vardır. */
    private originHandleTarget(): CoordinateAxes | null {

        const axes = this.singleSelectedAxes();

        return axes !== null && axes.getShowAxes() ? axes : null;

    }

    private originHandleAt(x: number, y: number, hitRadius: number): CoordinateAxes | null {

        const axes = this.originHandleTarget();

        return axes !== null && Math.hypot(x - axes.getOriginX(), y - axes.getOriginY()) <= hitRadius ? axes : null;

    }

    /**
     * O'yu çerçeve içinde tam birim kaydırır: sol + sağ ve yukarı + aşağı toplamı aynı kalır, sağ ve yukarı en az 1,
     * sol ve aşağı en az 0 (O sol alt köşeye gelince I. bölge olur).
     */
    private moveOrigin(pointerX: number, pointerY: number): void {

        if (this.originDrag === null) {
            return;
        }

        const { axes, originX, originY, extent } = this.originDrag;
        const unit = axes.getUnit();
        const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));
        const stepX = clamp(Math.round((pointerX - this.startX) / unit), -extent.left, extent.right - 1);
        const stepY = clamp(Math.round((pointerY - this.startY) / unit), 1 - extent.up, extent.down);

        axes.setOrigin(originX + stepX * unit, originY + stepY * unit);
        axes.setExtent({
            left: extent.left + stepX,
            right: extent.right - stepX,
            up: extent.up + stepY,
            down: extent.down - stepY
        });
        this.renderer.render();
        this.updateDeleteButton();

    }

    /**
     * Tek eksen takımında tutamaçlar: kenar tutamacı o yöndeki ekseni tam birim uzatır/kısaltır (sayılar ve çizgi
     * kalınlığı değişmez); köşe tutamacı karşı köşeye göre orantılı büyütür (birim büyür, sayılar ve oklar birlikte).
     */
    private applyAxesResize(axes: CoordinateAxes, pointerX: number, pointerY: number): void {

        if (this.activeHandle === null || this.resizeOriginals === null || this.resizeBounds === null) {
            return;
        }

        const original = this.resizeOriginals.axes[0];
        const unit = original.unit;
        const extent = { ...original.extent };

        switch (this.activeHandle) {
            case "right":
                extent.right = Math.round((pointerX - original.originX) / unit - 0.6);
                break;
            case "left":
                // Sol ve alt tutamaç okun ucundan çeyrek birim dışarıda (CoordinateAxes.getBounds).
                extent.left = Math.round((original.originX - pointerX) / unit - 0.75);
                break;
            case "top":
                extent.up = Math.round((original.originY - pointerY) / unit - 0.6);
                break;
            case "bottom":
                extent.down = Math.round((pointerY - original.originY) / unit - 0.75);
                break;
            default: {
                const anchor = this.getTextResizeAnchor(this.activeHandle, this.resizeBounds);
                const transform = this.computeCornerTransform(this.activeHandle, this.resizeBounds, pointerX, pointerY);
                axes.setUnit(unit * transform.scaleX);
                // Birim sınırda kaldıysa başlangıç da o oranla yer değiştirir.
                const scale = axes.getUnit() / unit;
                axes.setOrigin(
                    anchor.x + (original.originX - anchor.x) * scale,
                    anchor.y + (original.originY - anchor.y) * scale
                );
                this.renderer.render();
                this.updateDeleteButton();

                return;
            }
        }

        axes.setExtent(extent);
        this.renderer.render();
        this.updateDeleteButton();

    }

    private endCrop(): void {

        if (this.cropImage === null) {
            return;
        }

        this.cropImage = null;
        this.renderer.setCropPreview(null);
        this.renderer.render();

    }

    private applyResize(pointerX: number, pointerY: number): void {

        if (this.activeHandle === null || this.resizeBounds === null || this.resizeOriginals === null) {
            return;
        }

        const { scaleX, scaleY, offsetX, offsetY } = this.computeResizeTransform(
            this.activeHandle,
            this.resizeBounds,
            pointerX,
            pointerY
        );

        let strokeIndex = 0;

        for (const stroke of this.selectedStrokes) {
            const originalPoints = this.resizeOriginals.strokes[strokeIndex];

            stroke.setPoints(originalPoints.map((point) => new Point(
                point.getX() * scaleX + offsetX,
                point.getY() * scaleY + offsetY,
                point.getPressure(),
                point.getTimestamp()
            )));
            strokeIndex++;
        }

        let imageIndex = 0;

        for (const image of this.selectedImages) {
            const original = this.resizeOriginals.images[imageIndex];

            image.setGeometry(
                original.x * scaleX + offsetX,
                original.y * scaleY + offsetY,
                original.width * scaleX,
                original.height * scaleY
            );
            imageIndex++;
        }

        let textIndex = 0;

        for (const text of this.selectedTexts) {
            const original = this.resizeOriginals.texts[textIndex];
            const anchor = this.getTextResizeAnchor(this.activeHandle, this.resizeBounds);
            const scale = this.computeTextResizeScale(
                this.activeHandle,
                this.resizeBounds,
                pointerX,
                pointerY
            );

            text.setPosition(
                anchor.x + (original.x - anchor.x) * scale,
                anchor.y + (original.y - anchor.y) * scale
            );
            text.setScale(original.scale * scale);
            textIndex++;
        }

        // Başka nesnelerle birlikte seçili eksen: başlangıcı dönüşümle yer değiştirir; birim yalnız orantılı
        // (köşe) büyütmede büyür, kenardan germede eksenler bozulmasın diye aynı kalır.
        let axesIndex = 0;

        for (const axes of this.selectedAxes) {
            const original = this.resizeOriginals.axes[axesIndex];

            axes.setOrigin(original.originX * scaleX + offsetX, original.originY * scaleY + offsetY);
            axes.setUnit(scaleX === scaleY ? original.unit * scaleX : original.unit);
            axesIndex++;
        }

        this.renderer.render();
        this.updateDeleteButton();

    }

    private computeTextResizeScale(
        handle: ResizeHandle,
        bounds: SelectionBounds,
        pointerX: number,
        pointerY: number
    ): number {

        const anchor = this.getTextResizeAnchor(handle, bounds);
        const handlePosition = getResizeHandlePosition(handle, bounds);
        const movesX = Math.abs(handlePosition.x - bounds.minX) < 0.001 ||
            Math.abs(handlePosition.x - bounds.maxX) < 0.001;
        const movesY = Math.abs(handlePosition.y - bounds.minY) < 0.001 ||
            Math.abs(handlePosition.y - bounds.maxY) < 0.001;

        const scaleX = movesX ? (pointerX - anchor.x) / (handlePosition.x - anchor.x) : 1;
        const scaleY = movesY ? (pointerY - anchor.y) / (handlePosition.y - anchor.y) : 1;
        const rawScale = movesX && movesY
            ? (Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY)
            : (movesX ? scaleX : scaleY);

        return Math.max(0.01, Math.min(rawScale, 100));

    }

    private getTextResizeAnchor(
        handle: ResizeHandle,
        bounds: SelectionBounds
    ): { x: number; y: number } {

        switch (handle) {
            case "topLeft":
                return { x: bounds.maxX, y: bounds.maxY };
            case "top":
                return { x: bounds.minX, y: bounds.maxY };
            case "right":
                return { x: bounds.minX, y: bounds.minY };
            case "bottomRight":
                return { x: bounds.minX, y: bounds.minY };
            case "bottom":
                return { x: bounds.minX, y: bounds.minY };
            case "bottomLeft":
                return { x: bounds.maxX, y: bounds.minY };
            case "left":
                return { x: bounds.maxX, y: bounds.minY };
        }

    }

    private computeResizeTransform(
        handle: ResizeHandle,
        bounds: SelectionBounds,
        pointerX: number,
        pointerY: number
    ): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {

        if (handle === "topLeft" ||
            handle === "bottomRight" || handle === "bottomLeft") {
            return this.computeCornerTransform(handle, bounds, pointerX, pointerY);
        }

        return this.computeEdgeTransform(handle, bounds, pointerX, pointerY);

    }

    private computeCornerTransform(
        handle: CornerHandle,
        bounds: SelectionBounds,
        pointerX: number,
        pointerY: number
    ): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {

        let anchorX: number;
        let anchorY: number;
        let handleX: number;
        let handleY: number;

        switch (handle) {
            case "topLeft":
                anchorX = bounds.maxX;
                anchorY = bounds.maxY;
                handleX = bounds.minX;
                handleY = bounds.minY;
                break;
            case "bottomRight":
                anchorX = bounds.minX;
                anchorY = bounds.minY;
                handleX = bounds.maxX;
                handleY = bounds.maxY;
                break;
            case "bottomLeft":
                anchorX = bounds.maxX;
                anchorY = bounds.minY;
                handleX = bounds.minX;
                handleY = bounds.maxY;
                break;
        }

        const scaleX = handleX === anchorX ? 1 : (pointerX - anchorX) / (handleX - anchorX);
        const scaleY = handleY === anchorY ? 1 : (pointerY - anchorY) / (handleY - anchorY);
        const rawScale = Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY;
        const scale = Math.max(0.01, Math.min(rawScale, 100));

        return {
            scaleX: scale,
            scaleY: scale,
            offsetX: anchorX - anchorX * scale,
            offsetY: anchorY - anchorY * scale
        };

    }

    private computeEdgeTransform(
        handle: EdgeHandle,
        bounds: SelectionBounds,
        pointerX: number,
        pointerY: number
    ): { scaleX: number; scaleY: number; offsetX: number; offsetY: number } {

        const clampScale = (value: number): number => Math.max(0.01, Math.min(value, 100));

        switch (handle) {
            case "top": {
                const scaleY = clampScale((pointerY - bounds.maxY) / (bounds.minY - bounds.maxY));

                return {
                    scaleX: 1,
                    scaleY,
                    offsetX: 0,
                    offsetY: bounds.maxY - bounds.maxY * scaleY
                };
            }
            case "bottom": {
                const scaleY = clampScale((pointerY - bounds.minY) / (bounds.maxY - bounds.minY));

                return {
                    scaleX: 1,
                    scaleY,
                    offsetX: 0,
                    offsetY: bounds.minY - bounds.minY * scaleY
                };
            }
            case "left": {
                const scaleX = clampScale((pointerX - bounds.maxX) / (bounds.minX - bounds.maxX));

                return {
                    scaleX,
                    scaleY: 1,
                    offsetX: bounds.maxX - bounds.maxX * scaleX,
                    offsetY: 0
                };
            }
            case "right": {
                const scaleX = clampScale((pointerX - bounds.minX) / (bounds.maxX - bounds.minX));

                return {
                    scaleX,
                    scaleY: 1,
                    offsetX: bounds.minX - bounds.minX * scaleX,
                    offsetY: 0
                };
            }
        }

    }

    private findObjectAt(x: number, y: number, unit: number = 1): SelectableObject | null {

        const strokes = this.document.getCurrentPage().getStrokes();

        for (let index = strokes.length - 1; index >= 0; index--) {
            const stroke = strokes[index];

            if (this.isStrokeHit(stroke, x, y, 6 * unit)) {
                return stroke;
            }
        }

        // Eksen takımı yalnız eksen çizgilerinden tutulur; içindeki boş alana basmak altındakini seçer.
        const allAxes = this.document.getCurrentPage().getAxes();

        for (let index = allAxes.length - 1; index >= 0; index--) {
            if (allAxes[index].hitTest(x, y, 8 * unit)) {
                return allAxes[index];
            }
        }

        const images = this.document.getCurrentPage().getImages();

        for (let index = images.length - 1; index >= 0; index--) {
            const image = images[index];

            if (this.isImageHit(image, x, y)) {
                return image;
            }
        }

        const texts = this.document.getCurrentPage().getTexts();

        for (let index = texts.length - 1; index >= 0; index--) {
            const text = texts[index];

            if (this.isTextHit(text, x, y)) {
                return text;
            }
        }

        return null;

    }

    private selectObjectsInBounds(endX: number, endY: number): void {

        const minX = Math.min(this.startX, endX);
        const maxX = Math.max(this.startX, endX);
        const minY = Math.min(this.startY, endY);
        const maxY = Math.max(this.startY, endY);

        if (!this.isAdditiveSelection) {
            this.clearSelectedObjects();
        }

        const strokes = this.document.getCurrentPage().getStrokes();
        // Çemberin merkezi ya da üçgenin diklik sembolü yakalanırsa şeklin hepsi seçilir.
        const caught = expandShapeGroups(strokes, strokes.filter((stroke) =>
            this.isStrokeInBounds(stroke, minX, minY, maxX, maxY)));

        for (const stroke of caught) {
            this.selectedStrokes.add(stroke);
        }

        for (const image of this.document.getCurrentPage().getImages()) {
            if (this.isImageInBounds(image, minX, minY, maxX, maxY)) {
                this.selectedImages.add(image);
            }
        }

        for (const text of this.document.getCurrentPage().getTexts()) {
            if (this.isTextInBounds(text, minX, minY, maxX, maxY)) {
                this.selectedTexts.add(text);
                text.setSelected(true);
            }
        }

        // Seçim dikdörtgeni eksen çizgilerinden birini keserse: eksenlerin içine çizilen grafiği seçerken eksenler
        // seçilmez.
        for (const axes of this.document.getCurrentPage().getAxes()) {
            if (axes.intersectsRect(minX, minY, maxX, maxY)) {
                this.selectedAxes.add(axes);
            }
        }

    }

    private isStrokeInBounds(
        stroke: Stroke,
        minX: number,
        minY: number,
        maxX: number,
        maxY: number
    ): boolean {

        const points = stroke.getPoints();

        if (points.length === 0) {
            return false;
        }

        let strokeMinX = Infinity;
        let strokeMaxX = -Infinity;
        let strokeMinY = Infinity;
        let strokeMaxY = -Infinity;

        for (const point of points) {
            strokeMinX = Math.min(strokeMinX, point.getX());
            strokeMaxX = Math.max(strokeMaxX, point.getX());
            strokeMinY = Math.min(strokeMinY, point.getY());
            strokeMaxY = Math.max(strokeMaxY, point.getY());
        }

        for (const point of arrowHeadPoints(stroke)) {
            strokeMinX = Math.min(strokeMinX, point.x);
            strokeMaxX = Math.max(strokeMaxX, point.x);
            strokeMinY = Math.min(strokeMinY, point.y);
            strokeMaxY = Math.max(strokeMaxY, point.y);
        }

        return strokeMaxX >= minX && strokeMinX <= maxX &&
            strokeMaxY >= minY && strokeMinY <= maxY;

    }

    private isImageInBounds(
        image: DocumentImage,
        minX: number,
        minY: number,
        maxX: number,
        maxY: number
    ): boolean {

        const visible = image.getVisibleRect();

        return visible.x + visible.width >= minX && visible.x <= maxX &&
            visible.y + visible.height >= minY && visible.y <= maxY;

    }

    private isTextInBounds(
        text: TextObject,
        minX: number,
        minY: number,
        maxX: number,
        maxY: number
    ): boolean {

        const bounds = this.renderer.getTextBounds(text);

        return bounds.maxX >= minX && bounds.minX <= maxX &&
            bounds.maxY >= minY && bounds.minY <= maxY;

    }

    private isImageHit(image: DocumentImage, x: number, y: number): boolean {

        return image.hitTest(x, y);

    }

    private isTextHit(text: TextObject, x: number, y: number): boolean {

        return text.hitTest(x, y, this.renderer.getTextBounds(text));

    }

    private isObjectSelected(selectedObject: SelectableObject): boolean {

        if (selectedObject instanceof Stroke) {
            return this.selectedStrokes.has(selectedObject);
        }

        if (selectedObject instanceof DocumentImage) {
            return this.selectedImages.has(selectedObject);
        }

        if (selectedObject instanceof CoordinateAxes) {
            return this.selectedAxes.has(selectedObject);
        }

        return this.selectedTexts.has(selectedObject);

    }

    private addObject(selectedObject: SelectableObject): void {

        if (selectedObject instanceof Stroke) {
            // Şekil eşleriyle birlikte: çemberin merkezi, diklik sembolü ve noktası (kullanıcı kararı 2026-12-26).
            for (const stroke of shapeGroup(this.document.getCurrentPage().getStrokes(), selectedObject)) {
                this.selectedStrokes.add(stroke);
            }
        } else if (selectedObject instanceof DocumentImage) {
            this.selectedImages.add(selectedObject);
        } else if (selectedObject instanceof CoordinateAxes) {
            this.selectedAxes.add(selectedObject);
        } else {
            this.selectedTexts.add(selectedObject);
            selectedObject.setSelected(true);
        }

    }

    private removeObject(selectedObject: SelectableObject): void {

        if (selectedObject instanceof Stroke) {
            for (const stroke of shapeGroup(this.document.getCurrentPage().getStrokes(), selectedObject)) {
                this.selectedStrokes.delete(stroke);
            }
        } else if (selectedObject instanceof DocumentImage) {
            this.selectedImages.delete(selectedObject);
        } else if (selectedObject instanceof CoordinateAxes) {
            this.selectedAxes.delete(selectedObject);
        } else {
            this.selectedTexts.delete(selectedObject);
            selectedObject.setSelected(false);
        }

    }

    private clearSelectedObjects(): void {

        this.selectedStrokes.clear();
        this.selectedImages.clear();
        this.selectedAxes.clear();
        for (const text of this.selectedTexts) {
            text.setSelected(false);
        }
        this.selectedTexts.clear();

    }

    private updateRendererSelection(): void {

        this.renderer.setSelectedStrokes([...this.selectedStrokes]);
        this.renderer.setSelectedImages([...this.selectedImages]);
        this.renderer.setSelectedTexts([...this.selectedTexts]);
        this.renderer.setSelectedAxes([...this.selectedAxes]);
        this.renderer.setOriginHandle(this.originHandleTarget());
        this.updateDeleteButton();

    }

    private isDoubleClickOnText(
        selectedObject: SelectableObject | null,
        event: PointerEvent
    ): selectedObject is TextObject {

        const now = performance.now();
        const tolerance = event.pointerType === "touch" ? 16 : 6;
        const isDoubleClick = selectedObject instanceof TextObject &&
            selectedObject === this.lastTextClick &&
            now - this.lastTextClickTime < 350 &&
            Math.hypot(event.offsetX - this.lastTextClickX, event.offsetY - this.lastTextClickY) <= tolerance;

        this.lastTextClick = selectedObject instanceof TextObject ? selectedObject : null;
        this.lastTextClickTime = now;
        this.lastTextClickX = event.offsetX;
        this.lastTextClickY = event.offsetY;

        return isDoubleClick;

    }

    public selectText(textObject: TextObject): void {

        this.clearSelectedObjects();
        this.addObject(textObject);
        this.updateRendererSelection();
        this.renderer.render();

    }

    public selectStroke(stroke: Stroke): void {

        this.clearSelectedObjects();
        this.addObject(stroke);
        this.updateRendererSelection();
        this.renderer.render();

    }

    public selectImage(image: DocumentImage): void {

        this.clearSelectedObjects();
        this.addObject(image);
        this.updateRendererSelection();
        this.renderer.render();

    }

    public selectAxes(axes: CoordinateAxes): void {

        this.clearSelectedObjects();
        this.addObject(axes);
        this.updateRendererSelection();
        this.renderer.render();

    }

    public setPhotoNavigator(navigator: PhotoNavigator | null): void {

        this.photoNavigator = navigator;
        this.updateDeleteButton();

    }

    public refreshOverlays(): void {

        this.updateDeleteButton();

    }

    private editText(textObject: TextObject): void {

        this.renderer.setSelectedTexts([]);
        this.renderer.render();
        this.removeDeleteButton();

        openTextEditor(textObject, (value) => {
            this.lastTextClick = null;
            const page = this.document.getCurrentPage();

            this.history.begin();

            if (value.trim() === "") {
                page.removeText(textObject);
                this.selectedTexts.delete(textObject);
                textObject.setSelected(false);
            } else {
                textObject.setText(value);
            }

            this.history.commit();
            this.updateRendererSelection();
            this.renderer.render();
        }, this.drawingContext.getViewport());

    }

    private updateDeleteButton(): void {

        const bounds = this.renderer.getSelectionBounds();

        if (bounds === null) {
            if (this.deleteButton !== null) {
                this.deleteButton.hidden = true;
            }

            this.updatePhotoNavButtons(null);
            this.updateAxesButtons(null);
            this.updateArrowButtons(null);

            return;
        }

        if (this.deleteButton === null) {
            this.deleteButton = document.createElement("button");
            this.deleteButton.type = "button";
            this.deleteButton.className = "selection-delete-button";
            this.deleteButton.title = "Sil";
            this.deleteButton.setAttribute("aria-label", "Seçili nesneleri sil");
            this.deleteButton.innerHTML = [
                `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none"`,
                ` stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
                `<path d="M18 6 6 18"/>`,
                `<path d="m6 6 12 12"/>`,
                `</svg>`
            ].join("");
            this.deleteButton.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                this.deleteSelection();
            });
            document.body.appendChild(this.deleteButton);
        }

        this.deleteButton.style.left = `${this.drawingContext.getViewport().worldToScreenX(bounds.maxX)}px`;
        this.deleteButton.style.top = `${this.drawingContext.getViewport().worldToScreenY(bounds.minY) + getTitlebarOffset()}px`;
        this.deleteButton.hidden = false;
        this.updatePhotoNavButtons(bounds);
        this.updateAxesButtons(bounds);
        this.updateArrowButtons(bounds);

    }

    private singleSelectedLine(): Stroke | null {

        const stroke = this.selectedStrokes.size === 1 && this.selectionCount() === 1
            ? [...this.selectedStrokes][0]
            : null;

        return stroke !== null && stroke.isArrowLine() ? stroke : null;

    }

    /**
     * Tek şekil çizgisi seçiliyken seçim kutusunun üstünde iki düğme: o uca ok ucu ekler ya da kaldırır (geri alınır).
     * Simge çizginin o ucunun yönünü gösterir; soldaki uç soldaki düğmededir.
     */
    private updateArrowButtons(bounds: SelectionBounds | null): void {

        const line = bounds === null ? null : this.singleSelectedLine();

        if (line === null || bounds === null) {
            for (const button of this.arrowButtons?.values() ?? []) {
                button.hidden = true;
            }

            return;
        }

        if (this.arrowButtons === null) {
            this.arrowButtons = new Map((["start", "end"] as const).map((end) => [end, this.createArrowButton(end)]));
        }

        const viewport = this.drawingContext.getViewport();
        const [first, second] = line.getPoints();
        const angle = Math.atan2(second.getY() - first.getY(), second.getX() - first.getX()) * 180 / Math.PI;
        const pressed: Record<LineEnd, boolean> = { start: line.hasArrowStart(), end: line.hasArrowEnd() };
        const titles: Record<LineEnd, string> = {
            start: pressed.start ? "Baştaki Oku Kaldır" : "Başa Ok Ekle",
            end: pressed.end ? "Sondaki Oku Kaldır" : "Sona Ok Ekle"
        };
        const order: LineEnd[] = first.getX() <= second.getX() ? ["start", "end"] : ["end", "start"];
        const left = viewport.worldToScreenX(bounds.minX);
        const top = viewport.worldToScreenY(bounds.minY) + getTitlebarOffset();
        const rowY = top - 30 < getTitlebarOffset() + 26 ? top + 30 : top - 30;

        order.forEach((end, index) => {
            const button = this.arrowButtons?.get(end);

            if (button === undefined) {
                return;
            }

            const icon = button.firstElementChild as SVGElement | null;
            icon?.style.setProperty("transform", `rotate(${end === "end" ? angle : angle + 180}deg)`);
            button.style.left = `${left + 22 + index * 52}px`;
            button.style.top = `${rowY}px`;
            button.classList.toggle("axes-option--on", pressed[end]);
            button.setAttribute("aria-pressed", String(pressed[end]));
            button.title = titles[end];
            button.hidden = false;
        });

    }

    private createArrowButton(end: LineEnd): HTMLButtonElement {

        const button = document.createElement("button");
        button.type = "button";
        button.className = "selection-delete-button axes-option";
        button.setAttribute("aria-label", end === "start" ? "Başta ok" : "Sonda ok");
        button.innerHTML = ARROW_OPTION_ICON;
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.toggleLineArrow(end);
        });
        document.body.appendChild(button);

        return button;

    }

    private toggleLineArrow(end: LineEnd): void {

        const line = this.singleSelectedLine();

        if (line === null) {
            return;
        }

        this.history.begin();
        line.setArrows(
            end === "start" ? !line.hasArrowStart() : line.hasArrowStart(),
            end === "end" ? !line.hasArrowEnd() : line.hasArrowEnd()
        );
        this.history.commit();
        this.updateRendererSelection();
        this.renderer.render();

    }

    /**
     * Tek eksen takımı seçiliyken sol üst köşesinin üstünde üç seçenek: dört bölge / I. bölge, sayılar, ızgara. Seçilen
     * değer bu cihaza da kaydedilir; yeni eksenler öyle gelir (kullanıcı kararı 2026-12-25).
     */
    private updateAxesButtons(bounds: SelectionBounds | null): void {

        const axes = bounds === null ? null : this.singleSelectedAxes();

        if (axes === null || bounds === null) {
            for (const button of this.axesButtons?.values() ?? []) {
                button.hidden = true;
            }

            return;
        }

        if (this.axesButtons === null) {
            this.axesButtons = new Map((["quadrant", "axes", "numbers", "grid"] as const)
                .map((option) => [option, this.createAxesButton(option)]));
        }

        const viewport = this.drawingContext.getViewport();
        const pressed: Record<AxesOption, boolean> = {
            quadrant: axes.isFirstQuadrant(),
            axes: axes.getShowAxes(),
            numbers: axes.getShowNumbers(),
            grid: axes.getShowGrid()
        };
        // İpucu basınca ne olacağını söyler.
        const titles: Record<AxesOption, string> = {
            quadrant: pressed.quadrant ? "Dört Bölge" : "Yalnız I. Bölge",
            axes: pressed.axes ? "Eksenleri Gizle" : "Eksenleri Göster",
            numbers: pressed.numbers ? "Sayıları Gizle" : "Sayıları Göster",
            grid: pressed.grid ? "Izgarayı Gizle" : "Izgarayı Göster"
        };
        const left = viewport.worldToScreenX(bounds.minX);
        const top = viewport.worldToScreenY(bounds.minY) + getTitlebarOffset();
        // Seçim kutusunun üstünde yer yoksa düğmeler kutunun içine, üst kenarın altına iner.
        const rowY = top - 30 < getTitlebarOffset() + 26 ? top + 30 : top - 30;
        let index = 0;

        for (const [option, button] of this.axesButtons) {
            button.style.left = `${left + 22 + index * 52}px`;
            button.style.top = `${rowY}px`;
            button.classList.toggle("axes-option--on", pressed[option]);
            button.setAttribute("aria-pressed", String(pressed[option]));
            button.title = titles[option];
            // Sayılar eksenlerle birlikte görünür; eksenler gizliyken sayı düğmesi kapalı.
            button.disabled = option === "numbers" && !axes.getShowAxes();
            button.hidden = false;
            index++;
        }

    }

    private createAxesButton(option: AxesOption): HTMLButtonElement {

        const labels: Record<AxesOption, string> = {
            quadrant: "Yalnız I. bölge",
            axes: "Eksenler",
            numbers: "Sayılar",
            grid: "Izgara"
        };
        const button = document.createElement("button");
        button.type = "button";
        button.className = "selection-delete-button axes-option";
        // Erişilebilir ad sabit, durumu aria-pressed söyler.
        button.setAttribute("aria-label", labels[option]);
        button.innerHTML = AXES_OPTION_ICONS[option];
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.toggleAxesOption(option);
        });
        document.body.appendChild(button);

        return button;

    }

    private toggleAxesOption(option: AxesOption): void {

        const axes = this.singleSelectedAxes();

        if (axes === null) {
            return;
        }

        this.history.begin();

        if (option === "quadrant") {
            const first = !axes.isFirstQuadrant();
            axes.setFirstQuadrant(first);
            updateAxesPreference("firstQuadrant", first);
        } else if (option === "numbers") {
            axes.setShowNumbers(!axes.getShowNumbers());
            updateAxesPreference("numbers", axes.getShowNumbers());
        } else if (option === "axes") {
            axes.setShowAxes(!axes.getShowAxes());
            // Eksenler ve ızgara birden gizlenmez: eksenleri gizleyince ızgara açılır.
            if (!axes.getShowAxes() && !axes.getShowGrid()) {
                axes.setShowGrid(true);
            }
        } else {
            axes.setShowGrid(!axes.getShowGrid());
            // Eksenler gizliyken ızgarayı kapatınca eksenler geri gelir.
            if (!axes.getShowGrid() && !axes.getShowAxes()) {
                axes.setShowAxes(true);
            }
        }

        if (option === "axes" || option === "grid") {
            updateAxesPreference("axes", axes.getShowAxes());
            updateAxesPreference("grid", axes.getShowGrid());
        }

        this.history.commit();
        // Eksenler gizlenince başlangıç tutamacı da kalkar.
        this.updateRendererSelection();
        this.renderer.render();

    }

    private updatePhotoNavButtons(bounds: SelectionBounds | null): void {

        const singleImage = this.singleSelectedImage();
        const show = bounds !== null &&
            singleImage !== null &&
            this.photoNavigator?.isLinkedHolder(singleImage) === true;

        if (!show) {
            if (this.prevPhotoButton !== null) {
                this.prevPhotoButton.hidden = true;
            }

            if (this.nextPhotoButton !== null) {
                this.nextPhotoButton.hidden = true;
            }

            return;
        }

        const viewport = this.drawingContext.getViewport();

        if (this.prevPhotoButton === null) {
            this.prevPhotoButton = this.createPhotoNavButton(
                "Önceki Fotoğraf",
                SelectionTool.ICON_PHOTO_PREV,
                -1
            );
        }

        if (this.nextPhotoButton === null) {
            this.nextPhotoButton = this.createPhotoNavButton(
                "Sonraki Fotoğraf",
                SelectionTool.ICON_PHOTO_NEXT,
                1
            );
        }

        // Düğmeler hep görünen kısmın solunda, dikeyde ortasında durur (kullanıcı isteği 2026-12-21, tahta denemesinden
        // sonra): kırpılmamış fotoğraflarda görünen kısım çerçevedir ve çerçevenin sol kenarı, yüksekliği her fotoğrafta
        // aynı kaldığı için düğmeler kaymaz; kenardan kırpınca görünen kısımla birlikte kayarlar.
        const visible = singleImage.getVisibleRect();
        const frameLeft = visible.x;
        const midY = visible.y + visible.height / 2;
        this.prevPhotoButton.style.left = `${viewport.worldToScreenX(frameLeft + 40)}px`;
        this.prevPhotoButton.style.top = `${viewport.worldToScreenY(midY - 26) + getTitlebarOffset()}px`;
        this.prevPhotoButton.hidden = false;
        this.prevPhotoButton.disabled = this.photoNavigator?.canStepPhoto(-1) !== true;

        this.nextPhotoButton.style.left = `${viewport.worldToScreenX(frameLeft + 40)}px`;
        this.nextPhotoButton.style.top = `${viewport.worldToScreenY(midY + 26) + getTitlebarOffset()}px`;
        this.nextPhotoButton.hidden = false;
        this.nextPhotoButton.disabled = this.photoNavigator?.canStepPhoto(1) !== true;

    }

    private createPhotoNavButton(
        label: string,
        icon: string,
        direction: 1 | -1
    ): HTMLButtonElement {

        const button = document.createElement("button");
        button.type = "button";
        button.className = "selection-delete-button";
        button.title = label;
        button.setAttribute("aria-label", label);
        button.innerHTML = icon;
        button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            this.photoNavigator?.requestStepPhoto(direction);
        });
        document.body.appendChild(button);

        return button;

    }

    private removeDeleteButton(): void {

        this.deleteButton?.remove();
        this.prevPhotoButton?.remove();
        this.nextPhotoButton?.remove();
        this.deleteButton = null;
        this.prevPhotoButton = null;
        this.nextPhotoButton = null;

        for (const button of this.axesButtons?.values() ?? []) {
            button.remove();
        }

        this.axesButtons = null;

        for (const button of this.arrowButtons?.values() ?? []) {
            button.remove();
        }

        this.arrowButtons = null;

    }

    private isStrokeHit(stroke: Stroke, x: number, y: number, padding: number): boolean {

        const points = stroke.getPoints();

        if (points.length === 0) {
            return false;
        }

        if (points.length === 1) {
            return this.getDistance(points[0].getX(), points[0].getY(), x, y) <= (
                this.getLineWidth(stroke, points[0]) / 2 + padding
            );
        }

        if (distanceToArrowHeads(stroke, x, y) <= padding) {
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

            if (distance <= lineWidth / 2 + padding) {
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
