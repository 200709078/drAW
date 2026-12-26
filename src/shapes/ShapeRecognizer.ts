// Sihirli Kalem'in şekil tanıyıcısı (kullanıcı kararı, 2026-12-25): elle çizilen çizgiyi düz çizgi, çember/elips, üçgen
// ya da dikdörtgen/kare olarak tanır; tanınamazsa null döner ve çizgi olduğu gibi kalır. Yapay zekâ yok, geometri:
// kapalılık, eşit aralıklı yeniden örnekleme, köşe bulma (Douglas–Peucker), elips için çerçeve uydurma; her aday için
// ortalama sapma çizgi boyuna oranlanır, eşiği geçen en iyi aday seçilir. Izgara verilirse (kareli zemin; kullanıcı
// kararı 2026-12-26) köşeler ızgara noktalarına oturur: çizgi uçları, üçgen ve dörtgen köşeleri; çemberin merkezi bir
// noktaya, yarıçapı yakınsa tam birime. O zaman 45° yakalama yok; diklik sembolü yalnız oturtunca tam 90° olan köşeye.

export type XY = { x: number; y: number };

export type RecognizedShape = {
    kind: "line" | "ellipse" | "triangle" | "rectangle" | "quadrilateral";
    /** Şeklin çizgisi; kapalı şekillerde ilk nokta sonda yinelenir. Dik üçgende ilk nokta dik köşedir. */
    points: XY[];
    /** Yalnız çemberde: merkez (Sihirli Kalem oraya küçük bir nokta koyar; kullanıcı isteği, 2026-12-25). */
    center?: XY;
    /** Yalnız dik üçgende: diklik sembolü P1, Q, P2 (Sihirli Kalem daha ince çizer; kullanıcı isteği, 2026-12-25). */
    mark?: XY[];
    /** Yalnız dik üçgende: diklik sembolünün ortasındaki küçük nokta (kullanıcı isteği, 2026-12-25). */
    markCenter?: XY;
};

/** Kare ızgara: noktaları (originX + k·step, originY + m·step). */
export type SnapGrid = {
    originX: number;
    originY: number;
    step: number;
};

export type RecognizeOptions = {
    /** Çerçeve köşegeni bundan kısaysa tanınmaz (dünya birimi; çağıran ekran pikselinden çevirir). */
    minSize: number;
    /** Verilirse köşeler bu ızgaranın noktalarına oturur. */
    grid?: SnapGrid;
};

const RESAMPLE_COUNT = 96;
const ELLIPSE_SEGMENTS = 96;
// Uç noktalar arası boşluk çerçeve köşegeninin bu oranından küçükse çizgi kapalı sayılır.
const CLOSED_GAP = 0.2;
// Düz çizgi: uçlar arası uzaklık / yol uzunluğu ve en büyük sapma / uzunluk.
const LINE_STRAIGHTNESS = 0.94;
const LINE_DEVIATION = 0.06;
// Köşe bulma eşiği (çevrenin oranı) ve neredeyse düz köşelerin elenmesi.
const CORNER_EPSILON = 0.035;
const FLAT_TURN = 25 * Math.PI / 180;
// Ortalama sapma / çerçeve köşegeni eşikleri.
const POLYGON_ERROR = 0.03;
const ELLIPSE_ERROR = 0.045;
// Yakalama: yatay/dikey/45°, eksen oranı, dik açı.
const LINE_SNAP = 7 * Math.PI / 180;
const EDGE_SNAP = 10 * Math.PI / 180;
const RIGHT_ANGLE_SNAP = 10 * Math.PI / 180;
const CIRCLE_RATIO = 1.2;
const SQUARE_RATIO = 1.1;
// Izgarada yarıçap (elipste yarı eksen) tam birime bu kadar yakınsa (birimin oranı) oraya oturur.
const RADIUS_SNAP = 0.25;

/** Izgaranın en yakın noktası. */
export function snapToGrid(point: XY, grid: SnapGrid): XY {

    return {
        x: grid.originX + Math.round((point.x - grid.originX) / grid.step) * grid.step,
        y: grid.originY + Math.round((point.y - grid.originY) / grid.step) * grid.step
    };

}

export function recognizeShape(input: readonly XY[], options: RecognizeOptions): RecognizedShape | null {

    const points = dedupe(input);

    if (points.length < 3) {
        return null;
    }

    const box = bounds(points);
    const diagonal = Math.hypot(box.width, box.height);

    if (diagonal < options.minSize) {
        return null;
    }

    const first = points[0];
    const last = points[points.length - 1];
    const gap = distance(first, last);

    const grid = options.grid;

    if (gap > CLOSED_GAP * diagonal) {
        const line = recognizeLine(points, grid);

        if (line !== null) {
            return line;
        }

        // Kapanışta başlangıcı geçen çizgi (sık olur): başlangıca en yakın geldiği yerde kesilir.
        const end = overshootEnd(points, CLOSED_GAP * diagonal);

        return end === null ? null : recognizeClosed(points.slice(0, end + 1), box, diagonal, options.minSize, grid);
    }

    // Kapalı sayılsa da sonu başlangıcın ötesine taşmış olabilir: başlangıca en yakın geldiği yerde kesilir.
    const end = overshootEnd(points, gap) ?? points.length - 1;

    return recognizeClosed(points.slice(0, end + 1), box, diagonal, options.minSize, grid);

}

function recognizeClosed(
    points: readonly XY[], box: Box, diagonal: number, minSize: number, grid: SnapGrid | undefined
): RecognizedShape | null {

    const ring = resample([...points, points[0]], RESAMPLE_COUNT);
    const candidates: Array<{ shape: RecognizedShape; error: number }> = [];
    const polygon = findCorners(ring, box);

    if (polygon !== null) {
        const error = meanPolygonDistance(ring, polygon) / diagonal;

        if (error <= POLYGON_ERROR) {
            candidates.push({ shape: polygonShape(polygon, ring, minSize, grid), error });
        }
    }

    const ellipse = fitEllipse(ring, box, grid);

    if (ellipse.error / diagonal <= ELLIPSE_ERROR) {
        candidates.push({ shape: ellipse.shape, error: ellipse.error / diagonal });
    }

    candidates.sort((a, b) => a.error - b.error);

    return candidates[0]?.shape ?? null;

}

function recognizeLine(points: readonly XY[], grid: SnapGrid | undefined): RecognizedShape | null {

    const start = points[0];
    const end = points[points.length - 1];
    const chord = distance(start, end);
    const length = pathLength(points);

    if (chord === 0 || chord / length < LINE_STRAIGHTNESS) {
        return null;
    }

    let deviation = 0;

    for (const point of points) {
        deviation = Math.max(deviation, distanceToSegment(point, start, end));
    }

    if (deviation / chord > LINE_DEVIATION) {
        return null;
    }

    // Izgarada uçlar ızgara noktalarına oturur (45° yakalama yok); iki uç aynı noktaya düşerse oturtulmaz.
    if (grid !== undefined) {
        const snappedStart = snapToGrid(start, grid);
        const snappedEnd = snapToGrid(end, grid);

        if (distance(snappedStart, snappedEnd) > 0) {
            return { kind: "line", points: [snappedStart, snappedEnd] };
        }
    }

    // Yataya, dikeye ya da 45°'ye yakınsa ortası ve boyu korunarak oraya döner.
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);

    if (Math.abs(angle - snapped) > LINE_SNAP) {
        return { kind: "line", points: [{ ...start }, { ...end }] };
    }

    const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const half = { x: Math.cos(snapped) * chord / 2, y: Math.sin(snapped) * chord / 2 };

    return {
        kind: "line",
        points: [
            { x: middle.x - half.x, y: middle.y - half.y },
            { x: middle.x + half.x, y: middle.y + half.y }
        ]
    };

}

/** Yolun son %40'ında başlangıca gap'ten yakın gelinen en yakın nokta; yoksa null. */
function overshootEnd(points: readonly XY[], gap: number): number | null {

    let best: number | null = null;
    let bestDistance = gap;

    for (let index = Math.floor(points.length * 0.6); index < points.length; index++) {
        const away = distance(points[index], points[0]);

        if (away < bestDistance) {
            bestDistance = away;
            best = index;
        }
    }

    return best;

}

/** Kapalı halkada köşeler; üç ya da dört köşe değilse null. */
function findCorners(ring: readonly XY[], box: Box): XY[] | null {

    const closed = ring.slice(0, -1);
    const perimeter = pathLength(ring);
    const center = centroid(closed);
    // Başlangıç: merkezden en uzak nokta (kesin köşe adayı); ikinci bölüm noktası ondan en uzak olan.
    let startIndex = 0;

    for (let index = 1; index < closed.length; index++) {
        if (distance(closed[index], center) > distance(closed[startIndex], center)) {
            startIndex = index;
        }
    }

    const rotated = [...closed.slice(startIndex), ...closed.slice(0, startIndex)];
    let farIndex = 0;

    for (let index = 1; index < rotated.length; index++) {
        if (distance(rotated[index], rotated[0]) > distance(rotated[farIndex], rotated[0])) {
            farIndex = index;
        }
    }

    // İnce uzun şekillerde kısa kenar kaybolmasın diye eşik kısa kenarın dörtte birini geçmez.
    const epsilon = Math.min(CORNER_EPSILON * perimeter, 0.25 * Math.min(box.width, box.height));
    const firstHalf = simplify(rotated.slice(0, farIndex + 1), epsilon);
    const secondHalf = simplify([...rotated.slice(farIndex), rotated[0]], epsilon);
    let corners = [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)];

    // Neredeyse düz köşeleri ve çok kısa kenarları ele.
    let changed = true;

    while (changed && corners.length > 3) {
        changed = false;

        for (let index = 0; index < corners.length; index++) {
            const previous = corners[(index - 1 + corners.length) % corners.length];
            const current = corners[index];
            const next = corners[(index + 1) % corners.length];
            const shortEdge = distance(previous, current) < 0.03 * perimeter;

            if (turnAngle(previous, current, next) < FLAT_TURN || shortEdge) {
                corners = corners.filter((_, other) => other !== index);
                changed = true;
                break;
            }
        }
    }

    return corners.length === 3 || corners.length === 4 ? corners : null;

}

function polygonShape(
    corners: readonly XY[], ring: readonly XY[], minSize: number, grid: SnapGrid | undefined
): RecognizedShape {

    const snapped = grid === undefined ? null : gridPolygon(corners, ring, minSize, grid);

    if (snapped !== null) {
        return snapped;
    }

    if (corners.length === 3) {
        const { corners: triangle, right } = snapTriangle(corners);

        return right === null ? closedShape("triangle", triangle) : rightTriangle(triangle, right, minSize);
    }

    const rectangle = axisRectangle(corners, ring);

    return rectangle !== null ? closedShape("rectangle", rectangle) : closedShape("quadrilateral", corners);

}

/**
 * Izgaradaki çokgen: köşeler ızgara noktalarına oturur. Eksenlere yakın dörtgen önce dikdörtgen olur, sonra kenarları
 * ızgara çizgilerine oturur. Üçgende diklik sembolü yalnız oturtunca tam 90° olan köşeye konur. Köşeler çakışır ya da
 * üçgen düzleşirse null (oturtulmadan tanınır).
 */
function gridPolygon(corners: readonly XY[], ring: readonly XY[], minSize: number, grid: SnapGrid): RecognizedShape | null {

    if (corners.length === 3) {
        const triangle = corners.map((point) => snapToGrid(point, grid));
        const [a, b, c] = triangle;
        const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

        if (area < grid.step * grid.step / 4) {
            return null;
        }

        for (let index = 0; index < 3; index++) {
            const vertex = triangle[index];
            const toB = sub(triangle[(index + 1) % 3], vertex);
            const toC = sub(triangle[(index + 2) % 3], vertex);

            // Izgara noktaları tam sayı katları olduğundan dik açı tam sıfır iç çarpım verir (kayan nokta payıyla).
            if (Math.abs(dot(toB, toC)) <= 1e-6 * grid.step * grid.step) {
                return rightTriangle(triangle, index, minSize);
            }
        }

        return closedShape("triangle", triangle);
    }

    const rectangle = axisRectangle(corners, ring);

    if (rectangle !== null) {
        const topLeft = snapToGrid(rectangle[0], grid);
        const bottomRight = snapToGrid(rectangle[2], grid);

        if (bottomRight.x - topLeft.x <= 0 || bottomRight.y - topLeft.y <= 0) {
            return null;
        }

        return closedShape("rectangle", [
            topLeft,
            { x: bottomRight.x, y: topLeft.y },
            bottomRight,
            { x: topLeft.x, y: bottomRight.y }
        ]);
    }

    const quadrilateral = corners.map((point) => snapToGrid(point, grid));
    const distinct = new Set(quadrilateral.map((point) => `${point.x},${point.y}`));

    return distinct.size === 4 ? closedShape("quadrilateral", quadrilateral) : null;

}

/**
 * Dört kenarı da yataya ya da dikeye yakınsa eksenlere oturan dikdörtgen (oranı 1'e yakınsa kare). Kenarların yeri
 * köşelerden değil, o kenara düşen bütün noktaların ortalamasından gelir (köşeler yuvarlak çizilir).
 */
function axisRectangle(corners: readonly XY[], ring: readonly XY[]): XY[] | null {

    const longest = Math.max(...corners.map((point, index) => distance(point, corners[(index + 1) % 4])));

    for (let index = 0; index < 4; index++) {
        const a = corners[index];
        const b = corners[(index + 1) % 4];
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const offAxis = Math.abs(angle - Math.round(angle / (Math.PI / 2)) * (Math.PI / 2));
        // Kısa kenarın açısı köşe kaymasından çok etkilenir; ona iki kat pay.
        const allowed = distance(a, b) < 0.25 * longest ? 2 * EDGE_SNAP : EDGE_SNAP;

        if (offAxis > allowed) {
            return null;
        }
    }

    const xs = corners.map((point) => point.x).sort((a, b) => a - b);
    const ys = corners.map((point) => point.y).sort((a, b) => a - b);
    let left = (xs[0] + xs[1]) / 2;
    let right = (xs[2] + xs[3]) / 2;
    let top = (ys[0] + ys[1]) / 2;
    let bottom = (ys[2] + ys[3]) / 2;
    const sides = { left: [] as number[], right: [] as number[], top: [] as number[], bottom: [] as number[] };

    for (const point of ring) {
        const away = {
            left: Math.abs(point.x - left), right: Math.abs(point.x - right),
            top: Math.abs(point.y - top), bottom: Math.abs(point.y - bottom)
        };
        const side = (Object.keys(away) as Array<keyof typeof away>).sort((a, b) => away[a] - away[b])[0];
        sides[side].push(side === "left" || side === "right" ? point.x : point.y);
    }

    const mean = (values: number[], fallback: number): number =>
        values.length === 0 ? fallback : values.reduce((sum, value) => sum + value, 0) / values.length;
    left = mean(sides.left, left);
    right = mean(sides.right, right);
    top = mean(sides.top, top);
    bottom = mean(sides.bottom, bottom);
    const width = right - left;
    const height = bottom - top;

    if (Math.max(width, height) / Math.min(width, height) <= SQUARE_RATIO) {
        const side = (width + height) / 2;
        const centerX = (left + right) / 2;
        const centerY = (top + bottom) / 2;
        left = centerX - side / 2;
        right = centerX + side / 2;
        top = centerY - side / 2;
        bottom = centerY + side / 2;
    }

    return [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom }
    ];

}

/**
 * Dik açıya yakın köşe 90°'ye oturur: dik kenarlar eksenlere yakınsa eksenlere, değilse köşe Thales çemberine taşınır
 * (hipotenüs yataya ya da dikeye yakınsa önce o düzelir). Dik açı yoksa yataya yakın kenar yatay olur.
 */
function snapTriangle(input: readonly XY[]): { corners: XY[]; right: number | null } {

    const corners = input.map((point) => ({ ...point }));

    for (let index = 0; index < 3; index++) {
        const a = corners[(index + 2) % 3];
        const vertex = corners[index];
        const b = corners[(index + 1) % 3];
        const angle = Math.acos(clamp(dot(sub(a, vertex), sub(b, vertex)) / (distance(a, vertex) * distance(b, vertex)), -1, 1));

        if (Math.abs(angle - Math.PI / 2) > RIGHT_ANGLE_SNAP) {
            continue;
        }

        // Dik kenarlar eksenlere yakınsa köşe (a.x, b.y) ya da (b.x, a.y) olur; değilse Thales çemberine taşınır.
        const options = [{ x: a.x, y: b.y }, { x: b.x, y: a.y }];
        const nearest = options.sort((p, q) => distance(p, vertex) - distance(q, vertex))[0];

        if (distance(nearest, vertex) < 0.15 * distance(a, b)) {
            corners[index] = nearest;
        } else {
            // Hipotenüs yataya (ya da dikeye) yakınsa önce o düzelir (dik açı üstte duran üçgen; kullanıcı, 2026-12-25).
            const slope = Math.atan2(b.y - a.y, b.x - a.x);

            if (Math.abs(slope - Math.round(slope / Math.PI) * Math.PI) <= EDGE_SNAP) {
                a.y = b.y = (a.y + b.y) / 2;
            } else if (Math.abs(slope - (Math.floor(slope / Math.PI) * Math.PI + Math.PI / 2)) <= EDGE_SNAP) {
                a.x = b.x = (a.x + b.x) / 2;
            }

            const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            const radius = distance(a, b) / 2;
            const away = distance(vertex, middle) || 1;
            corners[index] = {
                x: middle.x + (vertex.x - middle.x) * radius / away,
                y: middle.y + (vertex.y - middle.y) * radius / away
            };
        }

        return { corners, right: index };
    }

    for (let index = 0; index < 3; index++) {
        const a = corners[index];
        const b = corners[(index + 1) % 3];
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const offHorizontal = Math.abs(angle - Math.round(angle / Math.PI) * Math.PI);

        if (offHorizontal <= EDGE_SNAP) {
            const y = (a.y + b.y) / 2;
            a.y = y;
            b.y = y;
            break;
        }
    }

    return { corners, right: null };

}

/**
 * Dik üçgen (dik köşeden başlar) ve diklik sembolü: dik kenarlar üzerindeki P1, P2 ve köşe Q (kullanıcı isteği,
 * 2026-12-25). Sembol kısa dik kenarın %18'i, en çok tanıma alt sınırı kadar (ekranda 24 px).
 */
function rightTriangle(corners: readonly XY[], right: number, minSize: number): RecognizedShape {

    const vertex = corners[right];
    const b = corners[(right + 1) % 3];
    const c = corners[(right + 2) % 3];
    const size = Math.min(0.18 * Math.min(distance(vertex, b), distance(vertex, c)), minSize);
    const along = (to: XY): XY => {
        const length = distance(vertex, to) || 1;
        return { x: (to.x - vertex.x) * size / length, y: (to.y - vertex.y) * size / length };
    };
    const toB = along(b);
    const toC = along(c);
    const p1 = { x: vertex.x + toB.x, y: vertex.y + toB.y };
    const p2 = { x: vertex.x + toC.x, y: vertex.y + toC.y };
    const corner = { x: vertex.x + toB.x + toC.x, y: vertex.y + toB.y + toC.y };

    const markCenter = { x: vertex.x + (toB.x + toC.x) / 2, y: vertex.y + (toB.y + toC.y) / 2 };

    return { kind: "triangle", points: [{ ...vertex }, { ...b }, { ...c }, { ...vertex }], mark: [p1, corner, p2], markCenter };

}

/** Eksenlere oturan elips, çerçeveden; eksen oranı 1'e yakınsa çember. Hata: ortalama uzaklık (yaklaşık). */
function fitEllipse(ring: readonly XY[], box: Box, grid: SnapGrid | undefined): { shape: RecognizedShape; error: number } {

    let centerX = box.x + box.width / 2;
    let centerY = box.y + box.height / 2;
    let radiusX = box.width / 2;
    let radiusY = box.height / 2;
    let total = 0;

    for (const point of ring) {
        const normalized = Math.hypot((point.x - centerX) / (radiusX || 1), (point.y - centerY) / (radiusY || 1));
        total += Math.abs(normalized - 1) * (radiusX + radiusY) / 2;
    }

    const circle = Math.max(radiusX, radiusY) / Math.max(1e-9, Math.min(radiusX, radiusY)) <= CIRCLE_RATIO;

    if (circle) {
        radiusX = radiusY = (radiusX + radiusY) / 2;
    }

    // Izgarada merkez ızgara noktasına, yarıçap (yarı eksenler) yakınsa tam birime oturur.
    if (grid !== undefined) {
        const center = snapToGrid({ x: centerX, y: centerY }, grid);
        const snapRadius = (radius: number): number => {
            const whole = Math.round(radius / grid.step) * grid.step;

            return whole > 0 && Math.abs(radius - whole) <= RADIUS_SNAP * grid.step ? whole : radius;
        };
        centerX = center.x;
        centerY = center.y;
        radiusX = snapRadius(radiusX);
        radiusY = circle ? radiusX : snapRadius(radiusY);
    }

    const points: XY[] = [];

    for (let index = 0; index < ELLIPSE_SEGMENTS; index++) {
        const angle = index / ELLIPSE_SEGMENTS * Math.PI * 2;
        points.push({ x: centerX + radiusX * Math.cos(angle), y: centerY + radiusY * Math.sin(angle) });
    }

    points.push({ ...points[0] });

    const shape: RecognizedShape = circle
        ? { kind: "ellipse", points, center: { x: centerX, y: centerY } }
        : { kind: "ellipse", points };

    return { shape, error: total / ring.length };

}

function closedShape(kind: RecognizedShape["kind"], corners: readonly XY[]): RecognizedShape {

    return { kind, points: [...corners.map((point) => ({ ...point })), { ...corners[0] }] };

}

function meanPolygonDistance(ring: readonly XY[], corners: readonly XY[]): number {

    let total = 0;

    for (const point of ring) {
        let nearest = Infinity;

        for (let index = 0; index < corners.length; index++) {
            nearest = Math.min(nearest, distanceToSegment(point, corners[index], corners[(index + 1) % corners.length]));
        }

        total += nearest;
    }

    return total / ring.length;

}

/** Douglas–Peucker: uçlar korunur. */
function simplify(points: readonly XY[], epsilon: number): XY[] {

    if (points.length < 3) {
        return [...points];
    }

    const start = points[0];
    const end = points[points.length - 1];
    let farthest = 0;
    let farthestIndex = 0;

    for (let index = 1; index < points.length - 1; index++) {
        const away = distanceToSegment(points[index], start, end);

        if (away > farthest) {
            farthest = away;
            farthestIndex = index;
        }
    }

    if (farthest <= epsilon) {
        return [start, end];
    }

    const left = simplify(points.slice(0, farthestIndex + 1), epsilon);
    const right = simplify(points.slice(farthestIndex), epsilon);

    return [...left.slice(0, -1), ...right];

}

/** Yol boyunca eşit aralıklı count nokta. */
function resample(points: readonly XY[], count: number): XY[] {

    const step = pathLength(points) / (count - 1);
    const result: XY[] = [{ ...points[0] }];
    let carried = 0;
    let previous = points[0];

    for (let index = 1; index < points.length; index++) {
        let current = points[index];
        let segment = distance(previous, current);

        while (carried + segment >= step && segment > 0) {
            const ratio = (step - carried) / segment;
            const point = { x: previous.x + (current.x - previous.x) * ratio, y: previous.y + (current.y - previous.y) * ratio };
            result.push(point);
            previous = point;
            segment = distance(previous, current);
            carried = 0;
        }

        carried += segment;
        previous = current;
        current = points[index];
    }

    while (result.length < count) {
        result.push({ ...points[points.length - 1] });
    }

    return result.slice(0, count);

}

function dedupe(points: readonly XY[]): XY[] {

    const result: XY[] = [];

    for (const point of points) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
            continue;
        }

        const last = result[result.length - 1];

        if (last === undefined || last.x !== point.x || last.y !== point.y) {
            result.push({ x: point.x, y: point.y });
        }
    }

    return result;

}

type Box = { x: number; y: number; width: number; height: number };

function bounds(points: readonly XY[]): Box {

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const point of points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
    }

    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };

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

function pathLength(points: readonly XY[]): number {

    let length = 0;

    for (let index = 1; index < points.length; index++) {
        length += distance(points[index - 1], points[index]);
    }

    return length;

}

/** Köşedeki dönüş açısı: 0 düz devam, π geri dönüş. */
function turnAngle(previous: XY, current: XY, next: XY): number {

    const incoming = Math.atan2(current.y - previous.y, current.x - previous.x);
    const outgoing = Math.atan2(next.y - current.y, next.x - current.x);
    let turn = Math.abs(outgoing - incoming);

    if (turn > Math.PI) {
        turn = 2 * Math.PI - turn;
    }

    return turn;

}

function distanceToSegment(point: XY, start: XY, end: XY): number {

    const length = distance(start, end);

    if (length === 0) {
        return distance(point, start);
    }

    const t = clamp(dot(sub(point, start), sub(end, start)) / (length * length), 0, 1);

    return distance(point, { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t });

}

function distance(a: XY, b: XY): number {

    return Math.hypot(a.x - b.x, a.y - b.y);

}

function sub(a: XY, b: XY): XY {

    return { x: a.x - b.x, y: a.y - b.y };

}

function dot(a: XY, b: XY): number {

    return a.x * b.x + a.y * b.y;

}

function clamp(value: number, min: number, max: number): number {

    return Math.min(max, Math.max(min, value));

}
