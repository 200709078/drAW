// Şekil çizgisinin ok uçları (kullanıcı kararı 2026-12-26): koordinat eksenlerindeki gibi dolu üçgen. Boyu 12 + 3 × çizgi
// kalınlığı, en çok çizginin üçte biri; yarı genişliği boyunun 0,4'ü. Çizgi ok ucunun içinde, boyunun yarısında biter
// ki uç sivri kalsın. Çizici, seçim kutusu ve silgiler aynı hesabı kullanır.

import type { Stroke } from "../document/Stroke";

export type XY = { x: number; y: number };

export type ArrowHead = { tip: XY; left: XY; right: XY };

export type ArrowLine = {
    /** Çizginin çizilecek kısmı: ok ucu olan uçta kısalır. */
    start: XY;
    end: XY;
    heads: ArrowHead[];
};

const BASE_LENGTH = 12;
const WIDTH_FACTOR = 3;
const HALF_WIDTH_RATIO = 0.4;
const MAX_LENGTH_RATIO = 1 / 3;

export function arrowLine(start: XY, end: XY, lineWidth: number, arrowStart: boolean, arrowEnd: boolean): ArrowLine {

    const length = Math.hypot(end.x - start.x, end.y - start.y);

    if (length === 0 || (!arrowStart && !arrowEnd)) {
        return { start: { ...start }, end: { ...end }, heads: [] };
    }

    const headLength = Math.min(BASE_LENGTH + WIDTH_FACTOR * lineWidth, length * MAX_LENGTH_RATIO);
    const half = headLength * HALF_WIDTH_RATIO;
    const ux = (end.x - start.x) / length;
    const uy = (end.y - start.y) / length;
    const heads: ArrowHead[] = [];
    // Ucu `tip` olan, `dx, dy` yönünü gösteren ok.
    const head = (tip: XY, dx: number, dy: number): ArrowHead => {
        const baseX = tip.x - dx * headLength;
        const baseY = tip.y - dy * headLength;

        return {
            tip: { ...tip },
            left: { x: baseX - dy * half, y: baseY + dx * half },
            right: { x: baseX + dy * half, y: baseY - dx * half }
        };
    };

    if (arrowStart) {
        heads.push(head(start, -ux, -uy));
    }

    if (arrowEnd) {
        heads.push(head(end, ux, uy));
    }

    const trim = headLength / 2;

    return {
        start: arrowStart ? { x: start.x + ux * trim, y: start.y + uy * trim } : { ...start },
        end: arrowEnd ? { x: end.x - ux * trim, y: end.y - uy * trim } : { ...end },
        heads
    };

}

/** Ok ucu olan şekil çizgisinin geometrisi; ok yoksa ya da çizgi iki noktalı şekil çizgisi değilse null. */
export function strokeArrowLine(stroke: Stroke): ArrowLine | null {

    if (!stroke.isArrowLine() || (!stroke.hasArrowStart() && !stroke.hasArrowEnd())) {
        return null;
    }

    const [first, second] = stroke.getPoints();

    return arrowLine(
        { x: first.getX(), y: first.getY() },
        { x: second.getX(), y: second.getY() },
        stroke.getLineWidth(),
        stroke.hasArrowStart(),
        stroke.hasArrowEnd()
    );

}

/** Ok uçlarının köşeleri (seçim kutusu); ok yoksa boş. */
export function arrowHeadPoints(stroke: Stroke): XY[] {

    return strokeArrowLine(stroke)?.heads.flatMap((head) => [head.tip, head.left, head.right]) ?? [];

}

/** Noktanın ok uçlarına uzaklığı: üçgenin içindeyse 0, ok yoksa sonsuz (silgi ve seçim isabeti). */
export function distanceToArrowHeads(stroke: Stroke, x: number, y: number): number {

    const line = strokeArrowLine(stroke);

    if (line === null) {
        return Infinity;
    }

    const point = { x, y };
    let nearest = Infinity;

    for (const head of line.heads) {
        if (insideTriangle(point, head.tip, head.left, head.right)) {
            return 0;
        }

        nearest = Math.min(
            nearest,
            distanceToSegment(point, head.tip, head.left),
            distanceToSegment(point, head.left, head.right),
            distanceToSegment(point, head.right, head.tip)
        );
    }

    return nearest;

}

function insideTriangle(point: XY, a: XY, b: XY, c: XY): boolean {

    const side = (p: XY, q: XY, r: XY): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const first = side(a, b, point);
    const second = side(b, c, point);
    const third = side(c, a, point);

    return (first >= 0 && second >= 0 && third >= 0) || (first <= 0 && second <= 0 && third <= 0);

}

function distanceToSegment(point: XY, start: XY, end: XY): number {

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));

    return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));

}
