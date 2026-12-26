import { Stroke } from "../document/Stroke";
import { Point } from "../document/Point";
import { DocumentImage, NO_CROP, type ImageCrop } from "../document/DocumentImage";
import { TextObject } from "../document/TextObject";
import { CoordinateAxes } from "../document/CoordinateAxes";
import type { DocumentSnapshot } from "../document/Document";
import { StorageError } from "../storage/StorageError";
import { StorageErrorKind } from "../storage/StorageError";

export const DRAWING_STATE_VERSION = 1;

export class DocumentStateSerializer {

    public serialize(snapshot: DocumentSnapshot): Record<string, unknown> {

        return {
            version: DRAWING_STATE_VERSION,
            strokes: snapshot.strokes.map((stroke) => ({
                color: stroke.getColor(),
                lineWidth: stroke.getLineWidth(),
                opacity: stroke.getOpacity(),
                shape: stroke.isShape(),
                // Ok uçları (2026-12-26) isteğe bağlı: yalnız açıkken yazılır. 0.0.13 ve öncesi okları yok sayar.
                ...(stroke.hasArrowStart() ? { arrowStart: true } : {}),
                ...(stroke.hasArrowEnd() ? { arrowEnd: true } : {}),
                points: stroke.getPoints().map((point) => [
                    point.getX(),
                    point.getY(),
                    point.getPressure(),
                    point.getTimestamp()
                ])
            })),
            images: snapshot.images.map((image) => ({
                dataUrl: image.getDataUrl(),
                x: image.getX(),
                y: image.getY(),
                width: image.getWidth(),
                height: image.getHeight(),
                // İsteğe bağlı alan: yalnız sığdırılan resimde yazılır, eski kayıtlar aynen okunur.
                ...(image.getFit() === "contain" ? { fit: "contain" } : {}),
                // Kırpma da isteğe bağlı: yalnız kırpılmış resimde yazılır.
                ...(image.isCropped() ? { crop: image.getCrop() } : {})
            })),
            texts: snapshot.texts.map((text) => ({
                text: text.getText(),
                x: text.getX(),
                y: text.getY(),
                color: text.getColor(),
                fontSize: text.getFontSize(),
                scale: text.getScale(),
                rotation: text.getRotation()
            })),
            // Koordinat eksenleri (2026-12-25) isteğe bağlı alan: yalnız eksen varsa yazılır. Eski sürümler alanı
            // tanımaz, eksensiz açar.
            ...(snapshot.axes.length > 0 ? { axes: snapshot.axes.map((axes) => axes.toJSON()) } : {})
        };

    }

    public deserialize(data: Record<string, unknown>): DocumentSnapshot {

        if (!this.isValidState(data)) {
            throw new StorageError(
                StorageErrorKind.CorruptRecord,
                "Çalışma alanı verisi bozuk."
            );
        }

        const strokes = data.strokes.map((serialized) => this.deserializeStroke(serialized));
        const images = data.images.map((serialized) => this.deserializeImage(serialized));
        const texts = data.texts.map((serialized) => this.deserializeText(serialized));
        // Bozuk bir eksen kaydı atlanır; çizimin geri kalanı açılır.
        const axes = Array.isArray(data.axes)
            ? data.axes.map((serialized) => CoordinateAxes.fromJSON(serialized))
                .filter((item): item is CoordinateAxes => item !== null)
            : [];

        return { strokes, images, texts, axes };

    }

    public isEmpty(snapshot: DocumentSnapshot): boolean {

        return snapshot.strokes.length === 0 &&
            snapshot.images.length === 0 &&
            snapshot.texts.length === 0 &&
            snapshot.axes.length === 0;

    }

    private deserializeStroke(serialized: Record<string, unknown>): Stroke {

        const stroke = new Stroke(
            serialized.color as string,
            serialized.lineWidth as number,
            serialized.opacity as number,
            serialized.shape as boolean
        );
        stroke.setArrows(serialized.arrowStart === true, serialized.arrowEnd === true);

        for (const pointData of serialized.points as Array<[number, number, number, number]>) {
            stroke.addPoint(new Point(
                pointData[0],
                pointData[1],
                pointData[2],
                pointData[3]
            ));
        }

        return stroke;

    }

    private deserializeImage(serialized: Record<string, unknown>): DocumentImage {

        return new DocumentImage(
            serialized.dataUrl as string,
            serialized.x as number,
            serialized.y as number,
            serialized.width as number,
            serialized.height as number,
            undefined,
            serialized.fit === "contain" ? "contain" : "fill",
            this.deserializeCrop(serialized.crop)
        );

    }

    private deserializeCrop(value: unknown): ImageCrop {

        if (typeof value !== "object" || value === null) {
            return NO_CROP;
        }

        const crop = value as Record<string, unknown>;
        const read = (side: unknown): number => typeof side === "number" && Number.isFinite(side) ? side : 0;

        return { top: read(crop.top), right: read(crop.right), bottom: read(crop.bottom), left: read(crop.left) };


    }

    private deserializeText(serialized: Record<string, unknown>): TextObject {

        return new TextObject(
            serialized.text as string,
            serialized.x as number,
            serialized.y as number,
            serialized.color as string,
            serialized.fontSize as number,
            serialized.scale as number,
            serialized.rotation as number
        );

    }

    private isValidState(
        data: Record<string, unknown>
    ): data is {
        version: number;
        strokes: Record<string, unknown>[];
        images: Record<string, unknown>[];
        texts: Record<string, unknown>[];
        axes?: unknown;
    } {

        return typeof data === "object" &&
            data !== null &&
            typeof data.version === "number" &&
            data.version >= 1 &&
            Array.isArray(data.strokes) &&
            Array.isArray(data.images) &&
            Array.isArray(data.texts);

    }

}
