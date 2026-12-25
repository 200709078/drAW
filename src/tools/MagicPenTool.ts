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

        const result = new Stroke(
            stroke.getColor(),
            shapeLineWidthForProfile(this.getLineWidth(), this.lineProfile),
            1,
            true
        );

        for (const point of shape.points) {
            result.addPoint(new Point(point.x, point.y));
        }

        this.history.begin();
        this.document.getCurrentPage().replaceStroke(stroke, [result]);
        this.history.commit();

    }

}
