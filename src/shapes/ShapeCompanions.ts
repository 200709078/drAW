// Sihirli Kalem şeklinin eşleri (kullanıcı kararı 2026-12-26): çemberin merkez noktası, dik üçgenin diklik sembolü ve
// sembolün ortasındaki nokta ayrı şekil çizgileridir ama şekille birlikte seçilir, taşınır ve silinir. Bağ kayıtta
// tutulmaz; geometriden ve sıradan anlaşılır: Sihirli Kalem eşleri sayfada şeklin hemen arkasına koyar, taşıma ve
// silme sırayı değiştirmez. Taşıma, büyütme ve esnetme (afin dönüşümler) ilişkileri bozmaz; dünkü çizimlerde de çalışır.
// Elle konan noktalar şekil çizgisi olmadığından hiç eşlenmez.

import type { Stroke } from "../document/Stroke";

type XY = { x: number; y: number };

// Çember halkası en az bu kadar noktalı (Sihirli Kalem 96 + 1 çizer).
const MIN_RING_POINTS = 16;
// Kayan nokta payı: şeklin boyutuna oranla.
const RELATIVE_EPSILON = 1e-6;

/** Çizginin bulunduğu grup: şekil ve eşleri (sayfa sırasıyla); eşi yoksa yalnız kendisi. */
export function shapeGroup(strokes: readonly Stroke[], stroke: Stroke): Stroke[] {

    const index = strokes.indexOf(stroke);

    if (index === -1 || !stroke.isShape()) {
        return [stroke];
    }

    // Kendisi şekil olabilir ya da bir ya da iki önceki şeklin eşi.
    for (let start = index; start >= Math.max(0, index - 2); start--) {
        const members = withCompanions(strokes, start);

        if (members.length > 1 && members.includes(stroke)) {
            return members;
        }
    }

    return [stroke];

}

/** Silinecek ya da seçilecek çizgilere eşlerini ekler (sırası sayfadaki gibi, her biri bir kez). */
export function expandShapeGroups(strokes: readonly Stroke[], chosen: Iterable<Stroke>): Stroke[] {

    const result = new Set<Stroke>();

    for (const stroke of chosen) {
        for (const member of shapeGroup(strokes, stroke)) {
            result.add(member);
        }
    }

    return strokes.filter((stroke) => result.has(stroke));

}

function withCompanions(strokes: readonly Stroke[], index: number): Stroke[] {

    const shape = strokes[index];

    if (!shape.isShape()) {
        return [shape];
    }

    const ring = closedRing(shape);

    if (ring === null) {
        return [shape];
    }

    const size = extent(ring);
    const epsilon = RELATIVE_EPSILON * Math.max(1, size);
    const next = strokes[index + 1];

    if (next === undefined || !next.isShape()) {
        return [shape];
    }

    // Çember (ya da sonradan esnetilip elipse dönmüş çember): halkanın ortasındaki tek nokta.
    if (ring.length >= MIN_RING_POINTS) {
        const dot = singlePoint(next);

        return dot !== null && distance(dot, centroid(ring)) <= epsilon ? [shape, next] : [shape];
    }

    // Dik üçgen: sembolün iki ucu aynı köşeden çıkan iki kenarda, köşesi ikisinin toplamı eksi köşe; ardından ortasındaki
    // nokta.
    if (ring.length !== 3) {
        return [shape];
    }

    const mark = next.getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));

    if (mark.length !== 3) {
        return [shape];
    }

    const [first, corner, second] = mark;

    for (let vertexIndex = 0; vertexIndex < 3; vertexIndex++) {
        const vertex = ring[vertexIndex];
        const b = ring[(vertexIndex + 1) % 3];
        const c = ring[(vertexIndex + 2) % 3];
        const onLegs = (onSegment(first, vertex, b, epsilon) && onSegment(second, vertex, c, epsilon)) ||
            (onSegment(first, vertex, c, epsilon) && onSegment(second, vertex, b, epsilon));
        const expectedCorner = { x: first.x + second.x - vertex.x, y: first.y + second.y - vertex.y };

        if (!onLegs || distance(corner, expectedCorner) > epsilon) {
            continue;
        }

        const members = [shape, next];
        const dot = strokes[index + 2];
        const middle = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
        const dotPoint = dot !== undefined && dot.isShape() ? singlePoint(dot) : null;

        if (dot !== undefined && dotPoint !== null && distance(dotPoint, middle) <= epsilon) {
            members.push(dot);
        }

        return members;
    }

    return [shape];

}

/** Kapalı şekil çizgisinin noktaları (sondaki yineleme olmadan); kapalı değilse null. */
function closedRing(stroke: Stroke): XY[] | null {

    const points = stroke.getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));

    if (points.length < 4) {
        return null;
    }

    const first = points[0];
    const last = points[points.length - 1];

    return first.x === last.x && first.y === last.y ? points.slice(0, -1) : null;

}

function singlePoint(stroke: Stroke): XY | null {

    const points = stroke.getPoints();

    return points.length === 1 ? { x: points[0].getX(), y: points[0].getY() } : null;

}

function centroid(points: readonly XY[]): XY {

    let x = 0;
    let y = 0;

    for (const point of points) {
        x += point.x;
        y += point.y;
    }

    return { x: x / points.length, y: y / points.length };

}

function extent(points: readonly XY[]): number {

    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);

    return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));

}

function onSegment(point: XY, start: XY, end: XY, epsilon: number): boolean {

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        return false;
    }

    const t = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;

    return t > 0 && t < 1 && distance(point, { x: start.x + t * dx, y: start.y + t * dy }) <= epsilon;

}

function distance(a: XY, b: XY): number {

    return Math.hypot(a.x - b.x, a.y - b.y);

}
