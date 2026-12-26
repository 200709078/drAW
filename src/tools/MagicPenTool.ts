import { PenTool } from "./PenTool";
import { DrawingContext } from "../models/DrawingContext";
import { Document } from "../document/Document";
import { Stroke } from "../document/Stroke";
import { Point } from "../document/Point";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { HistoryManager } from "../core/HistoryManager";
import { shapeLineWidthForProfile, type LineProfile } from "../platform/DeviceProfile";
import { recognizeShape, snapToGrid, type SnapGrid, type XY } from "../shapes/ShapeRecognizer";
import { AXES_GRID_STEP } from "../document/CoordinateAxes";
import { showHintOnce } from "../ui/HintNotice";

// Sihirli Kalem (kullanıcı kararı, 2026-12-25): normal kalem gibi çizer; kalem kalkınca çizgi düz çizgi, çember/elips,
// üçgen ya da dikdörtgen/kare olarak tanınırsa şekil çizgisine döner (aynı renk, şekil kalınlığı; eski Şekiller aracınınkiyle aynı). Tanınmazsa
// olduğu gibi kalır. Geçmişe iki adım yazılır: bir geri al elle çizilmiş hâli getirir, bir daha geri al çizgiyi siler.

// Çember merkezi ve diklik sembolü noktasının çapı: şekil çizgisinden küçük (kullanıcı, 2026-12-25), en az 3.
const CENTER_DOT_RATIO = 0.75;
const MIN_CENTER_DOT = 3;
// Diklik sembolü üçgenden ince (kullanıcı: "diklik sembolü de üçgenin çizildiği kalınlıktan daha ince olsun", 2026-12-25).
const RIGHT_MARK_RATIO = 0.5;
const MIN_RIGHT_MARK = 2;
// Bundan küçük çizimler (ekran pikseli, çerçeve köşegeni) şekle dönmez.
const MIN_SHAPE_SCREEN_SIZE = 24;

// Çizgi ucuna çift dokunuş ok ucunu açar/kapatır (kullanıcı kararı 2026-12-26). Uca yakın dokunuşun noktası hemen
// konmaz, ikinci dokunuş beklenir: gelmezse nokta konur, gelirse nokta konmaz, ok ucu değişir. İki dokunuş yerinden
// oynamamalı ve birbirine yakın olmalı; çok hızlı ikinci temas (titreme) sayılmaz.
const TAP_SLOP = 8;
const DOUBLE_TAP_MS = 350;
const MIN_TAP_GAP_MS = 60;
const LINE_END_RADIUS = 24;
const BOARD_LINE_END_RADIUS = 36;
const ARROW_HINT_KEY = "draw:magic-arrow-hint";
const ARROW_HINT = "İpucu: Ok ucu eklemek ya da kaldırmak için çizginin ucuna çift dokunun.";

type PendingTap = {
    stroke: Stroke;
    line: Stroke;
    end: "start" | "end";
    x: number;
    y: number;
    downTime: number;
    upTime: number;
    timer: ReturnType<typeof setTimeout> | null;
};

export class MagicPenTool extends PenTool {

    private static readonly MAGIC_CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath fill='%23111827' d='m5 27 3-8L23 4l5 5-15 15z'/%3E%3Cpath fill='%23fff' d='m21.6 5.4 5 5-1.7 1.7-5-5z'/%3E%3Cpath fill='%237c3aed' d='m5 27 3-8 5 5z'/%3E%3Cpath fill='%237c3aed' d='M24 18l1.2 2.8L28 22l-2.8 1.2L24 26l-1.2-2.8L20 22l2.8-1.2z'/%3E%3C/svg%3E\") 5 27, crosshair";

    private readonly lineProfile: LineProfile;
    private pending: PendingTap | null = null;
    private downTime = 0;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        lineProfile: LineProfile = "standard"
    ) {

        super(drawingContext, document, renderer, history);
        this.lineProfile = lineProfile;
        // Geri al, yinele ya da yeni çizim bekleyen dokunuşu geçersiz kılar: nokta sonradan başka bir hâle eklenmesin.
        history.addChangeListener((change) => {
            if (change !== "commit") {
                this.dropPending();
            }
        });

    }

    public override deactivate(): void {

        super.deactivate();
        this.flushPending();

    }

    public override cancel(): void {

        super.cancel();
        this.flushPending();

    }

    public override onPointerDown(event: PointerEvent): void {

        if (!this.isDrawing()) {
            const now = performance.now();
            const pending = this.pending;

            if (pending !== null) {
                const scale = this.drawingContext.getViewport().getScale();
                const close = Math.hypot(this.worldX(event) - pending.x, this.worldY(event) - pending.y) * scale <= TAP_SLOP;
                const soon = now - pending.upTime <= DOUBLE_TAP_MS;
                const apart = now - pending.downTime >= MIN_TAP_GAP_MS;

                if (close && soon && apart) {
                    // İkinci dokunuş olabilir: kalkınca karar verilir.
                    this.clearPendingTimer(pending);
                } else {
                    this.flushPending();
                }
            }

            this.downTime = now;
        }

        super.onPointerDown(event);

    }

    protected override holdStroke(stroke: Stroke): boolean {

        const scale = this.drawingContext.getViewport().getScale();
        const tap = this.isTap(stroke, scale);
        const point = stroke.getPoints()[0];
        const pending = this.pending;

        if (pending !== null) {
            this.clearPendingTimer(pending);
            this.pending = null;

            if (tap && Math.hypot(point.getX() - pending.x, point.getY() - pending.y) * scale <= TAP_SLOP) {
                this.history.discard();
                this.toggleArrow(pending.line, pending.end);

                return true;
            }

            // İkinci temas çift dokunuş değil: bekleyen nokta önce, kendi adımıyla konur.
            this.history.discard();
            this.placeDot(pending.stroke);
            this.history.begin();
        }

        if (!tap) {
            return false;
        }

        const target = this.lineEndAt(point.getX(), point.getY(), scale);

        if (target !== null) {
            this.history.discard();
            const waiting: PendingTap = {
                stroke,
                line: target.line,
                end: target.end,
                x: point.getX(),
                y: point.getY(),
                downTime: this.downTime,
                upTime: performance.now(),
                timer: null
            };
            waiting.timer = setTimeout(() => {
                waiting.timer = null;

                // Basılı bir temas varsa karar kalkınca verilir.
                if (this.pending === waiting && !this.isDrawing()) {
                    this.flushPending();
                }
            }, DOUBLE_TAP_MS);
            this.pending = waiting;

            return true;
        }

        // Kareli zeminde tek dokunuşla konan nokta da ızgara noktasına oturur (tek geri alma adımı).
        if (this.gridAt({ x: point.getX(), y: point.getY() }) !== undefined) {
            this.history.discard();
            this.placeDot(stroke);

            return true;
        }

        return false;

    }

    private isTap(stroke: Stroke, scale: number): boolean {

        const points = stroke.getPoints();
        const first = points[0];

        return points.every((point) =>
            Math.hypot(point.getX() - first.getX(), point.getY() - first.getY()) * scale <= TAP_SLOP);

    }

    /** Dokunulan yere en yakın şekil çizgisi ucu (üstteki çizgi önce); yarıçap ekranda 24 px, tahtada 36 px. */
    private lineEndAt(x: number, y: number, scale: number): { line: Stroke; end: "start" | "end" } | null {

        const radius = (this.lineProfile === "smartboard" ? BOARD_LINE_END_RADIUS : LINE_END_RADIUS) / scale;
        const strokes = this.document.getCurrentPage().getStrokes();
        let best: { line: Stroke; end: "start" | "end" } | null = null;
        let bestDistance = radius;

        for (let index = strokes.length - 1; index >= 0; index--) {
            const line = strokes[index];

            if (!line.isArrowLine()) {
                continue;
            }

            const [first, second] = line.getPoints();
            const ends: Array<["start" | "end", number]> = [
                ["start", Math.hypot(first.getX() - x, first.getY() - y)],
                ["end", Math.hypot(second.getX() - x, second.getY() - y)]
            ];

            for (const [end, away] of ends) {
                if (away < bestDistance) {
                    bestDistance = away;
                    best = { line, end };
                }
            }
        }

        return best;

    }

    private toggleArrow(line: Stroke, end: "start" | "end"): void {

        if (!this.document.getCurrentPage().getStrokes().includes(line)) {
            return;
        }

        this.history.begin();
        line.setArrows(
            end === "start" ? !line.hasArrowStart() : line.hasArrowStart(),
            end === "end" ? !line.hasArrowEnd() : line.hasArrowEnd()
        );
        this.history.commit();
        this.renderer.render();

    }

    /** Dokunuşun noktasını kendi geri alma adımıyla koyar; kareli zeminde ızgara noktasına oturur. */
    private placeDot(stroke: Stroke): void {

        const first = stroke.getPoints()[0];
        const grid = this.gridAt({ x: first.getX(), y: first.getY() });
        let dot = stroke;

        if (grid !== undefined) {
            const snapped = snapToGrid({ x: first.getX(), y: first.getY() }, grid);
            dot = new Stroke(stroke.getColor(), stroke.getLineWidth(), stroke.getOpacity());
            dot.addPoint(new Point(snapped.x, snapped.y, first.getPressure(), first.getTimestamp()));
        }

        this.history.begin();
        this.document.getCurrentPage().addStroke(dot);
        this.history.commit();
        this.renderer.render();

    }

    private flushPending(): void {

        const pending = this.pending;

        if (pending === null) {
            return;
        }

        this.clearPendingTimer(pending);
        this.pending = null;
        this.placeDot(pending.stroke);

    }

    private dropPending(): void {

        if (this.pending !== null) {
            this.clearPendingTimer(this.pending);
            this.pending = null;
        }

    }

    private clearPendingTimer(pending: PendingTap): void {

        if (pending.timer !== null) {
            clearTimeout(pending.timer);
            pending.timer = null;
        }

    }

    /**
     * Oturtulacak ızgara (kullanıcı kararı 2026-12-26): nokta bir koordinat düzleminin içindeyse ve düzlemin ızgarası
     * açıksa onun birim kareleri; değilse sayfanın Kareli kılavuzu açıksa 50 px'lik kareler; yoksa oturtma yok.
     */
    private gridAt(point: XY): SnapGrid | undefined {

        const planes = this.document.getCurrentPage().getAxes();

        for (let index = planes.length - 1; index >= 0; index--) {
            const plane = planes[index];
            const bounds = plane.getBounds();

            if (point.x >= bounds.minX && point.x <= bounds.maxX && point.y >= bounds.minY && point.y <= bounds.maxY) {
                if (plane.getShowGrid()) {
                    return { originX: plane.getOriginX(), originY: plane.getOriginY(), step: plane.getUnit() };
                }

                break;
            }
        }

        return this.renderer.getGuideLines() === "grid"
            ? { originX: 0, originY: 0, step: AXES_GRID_STEP }
            : undefined;

    }

    public override activate(): void {

        this.canvas.style.cursor = MagicPenTool.MAGIC_CURSOR;

    }

    protected override strokeFinished(stroke: Stroke): void {

        const scale = this.drawingContext.getViewport().getScale();
        const points = stroke.getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));
        // Hangi ızgara: çizginin çerçevesinin ortası nerede (düzlemin içinde mi).
        const xs = points.map((point) => point.x);
        const ys = points.map((point) => point.y);
        const middle = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
        const grid = this.gridAt(middle);
        const shape = recognizeShape(points, { minSize: MIN_SHAPE_SCREEN_SIZE / scale, grid });

        if (shape === null) {
            return;
        }

        if (shape.kind === "line") {
            showHintOnce(ARROW_HINT_KEY, ARROW_HINT);
        }

        const lineWidth = shapeLineWidthForProfile(this.getLineWidth(), this.lineProfile);
        const result = new Stroke(stroke.getColor(), lineWidth, 1, true);
        const replacements = [result];

        for (const point of shape.points) {
            result.addPoint(new Point(point.x, point.y));
        }

        if (shape.mark !== undefined) {
            const mark = new Stroke(stroke.getColor(), Math.max(MIN_RIGHT_MARK, lineWidth * RIGHT_MARK_RATIO), 1, true);

            for (const point of shape.mark) {
                mark.addPoint(new Point(point.x, point.y));
            }

            replacements.push(mark);
        }

        // Çemberin merkezi ve diklik sembolünün ortası: çizgiden biraz küçük bir nokta, şekille aynı geri alma adımında
        // (kullanıcı, 2026-12-25).
        for (const center of [shape.center, shape.markCenter]) {
            if (center !== undefined) {
                const dot = new Stroke(stroke.getColor(), Math.max(MIN_CENTER_DOT, lineWidth * CENTER_DOT_RATIO), 1, true);
                dot.addPoint(new Point(center.x, center.y));
                replacements.push(dot);
            }
        }

        this.history.begin();
        this.document.getCurrentPage().replaceStroke(stroke, replacements);
        this.history.commit();

        // Kareli zeminde (sayfanın Kareli kılavuzu ya da düzlemin ızgarası) çizgi, çizimin bittiği uçta oklu gelir
        // (vektör; kullanıcı kararı 2026-12-26). Ok ayrı geri alma adımı: ilk geri al yalnız oku kaldırır.
        if (shape.kind === "line" && grid !== undefined) {
            this.history.begin();
            result.setArrows(false, true);
            this.history.commit();
        }

    }

}
