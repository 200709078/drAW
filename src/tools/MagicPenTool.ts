import { PenTool } from "./PenTool";
import { DrawingContext } from "../models/DrawingContext";
import { Document } from "../document/Document";
import { Stroke } from "../document/Stroke";
import { Point } from "../document/Point";
import { DocumentRenderer } from "../renderers/DocumentRenderer";
import { HistoryManager } from "../core/HistoryManager";
import { shapeLineWidthForProfile, type LineProfile } from "../platform/DeviceProfile";
import { recognizeShape } from "../shapes/ShapeRecognizer";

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

export class MagicPenTool extends PenTool {

    private static readonly MAGIC_CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath fill='%23111827' d='m5 27 3-8L23 4l5 5-15 15z'/%3E%3Cpath fill='%23fff' d='m21.6 5.4 5 5-1.7 1.7-5-5z'/%3E%3Cpath fill='%237c3aed' d='m5 27 3-8 5 5z'/%3E%3Cpath fill='%237c3aed' d='M24 18l1.2 2.8L28 22l-2.8 1.2L24 26l-1.2-2.8L20 22l2.8-1.2z'/%3E%3C/svg%3E\") 5 27, crosshair";

    private readonly lineProfile: LineProfile;

    constructor(
        drawingContext: DrawingContext,
        document: Document,
        renderer: DocumentRenderer,
        history: HistoryManager,
        lineProfile: LineProfile = "standard"
    ) {

        super(drawingContext, document, renderer, history);
        this.lineProfile = lineProfile;

    }

    public override activate(): void {

        this.canvas.style.cursor = MagicPenTool.MAGIC_CURSOR;

    }

    protected override strokeFinished(stroke: Stroke): void {

        const scale = this.drawingContext.getViewport().getScale();
        const shape = recognizeShape(
            stroke.getPoints().map((point) => ({ x: point.getX(), y: point.getY() })),
            { minSize: MIN_SHAPE_SCREEN_SIZE / scale }
        );

        if (shape === null) {
            return;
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

    }

}
