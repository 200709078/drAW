import {
    AXES_DEFAULT_EXTENT,
    AXES_GRID_STEP,
    AXES_MAX_EXTENT,
    CoordinateAxes,
    snapToAxesGrid
} from "../document/CoordinateAxes";
import type { AxesPreferences } from "./AxesPreferences";

// Okun ucu son çentikten yarım birim ileride (CoordinateAxes ile aynı pay).
const OVERHANG = 0.5;

function fit(length: number, unit: number): number {

    return Math.max(1, Math.min(AXES_MAX_EXTENT, Math.floor(length / unit - OVERHANG)));

}

/** Düzlemin sığması gereken görünür alan (dünya birimi). */
export type VisibleArea = { minX: number; minY: number; maxX: number; maxY: number };

// Hazır düzlem sığmazsa denenen birimler (büyükten küçüğe; sayılar birimle orantılı, 40'ta ~14 px okunur kalır) ve her
// yarı eksende istenen en az birim; hiçbiri olmazsa en küçük birimle sığan kadar.
const FALLBACK_UNITS = [AXES_GRID_STEP, 40, 30];
const PREFERRED_MIN_EXTENT = 3;
// CoordinateAxes.getBounds ile aynı paylar: sol/alt ok + pay, sağ/üst ok + yazı.
const NEGATIVE_ROOM = 0.75;
const POSITIVE_ROOM = 0.6;

/**
 * Dokunma: başlangıç dokunulan yerde (kare köşesine oturur), her yöne 5 birim; I. bölgede yalnız sağa ve yukarı.
 * Görünür alan verilirse ve hazır düzlem oraya sığmıyorsa (telefon), her eksende sığan kadar birim kalır — x ve y
 * farklı olabilir —, birim gerekirse 40'a, 30'a iner (kullanıcı isteği, 2026-12-25: telefonda düzlem ekrandan
 * taşıyordu). Alan verilince düzlem her zaman alanın içine kaydırılır.
 */
export function createTappedAxes(x: number, y: number, preferences: AxesPreferences, visible?: VisibleArea): CoordinateAxes {

    const first = preferences.firstQuadrant;
    const make = (originX: number, originY: number, unit: number, extent: AxesExtentInput): CoordinateAxes =>
        new CoordinateAxes(originX, originY, unit, extent, preferences.numbers, preferences.grid, preferences.axes);
    const fullExtent = first
        ? { left: 0, right: AXES_DEFAULT_EXTENT, up: AXES_DEFAULT_EXTENT, down: 0 }
        : { left: AXES_DEFAULT_EXTENT, right: AXES_DEFAULT_EXTENT, up: AXES_DEFAULT_EXTENT, down: AXES_DEFAULT_EXTENT };
    const fitted = fitExtent(fullExtent, AXES_GRID_STEP, visible);

    if (visible === undefined) {
        return make(snapToAxesGrid(x), snapToAxesGrid(y), AXES_GRID_STEP, fullExtent);
    }

    const fits = sameExtent(fitted, fullExtent);
    let unit = fits ? AXES_GRID_STEP : FALLBACK_UNITS[FALLBACK_UNITS.length - 1];
    let extent = fits ? fullExtent : fitExtent(fullExtent, unit, visible);

    for (const candidate of fits ? [] : FALLBACK_UNITS) {
        const candidateExtent = fitExtent(fullExtent, candidate, visible);
        const halves = first ? [candidateExtent.right, candidateExtent.up]
            : [candidateExtent.left, candidateExtent.right, candidateExtent.up, candidateExtent.down];

        if (Math.min(...halves) >= Math.min(PREFERRED_MIN_EXTENT, AXES_DEFAULT_EXTENT)) {
            unit = candidate;
            extent = candidateExtent;
            break;
        }
    }

    const snap = (value: number): number => Math.round(value / unit) * unit;
    let originX = snap(x);
    let originY = snap(y);
    const bounds = make(originX, originY, unit, extent).getBounds();

    // Görünür alanın içine kaydır (hazır boy sığsa da: kenara yakın dokunuşta taşmasın). Kaydırma birimin katıdır,
    // başlangıç hizalı kalır; bu, karşı kenardan taşırsa tam sığacak kadar kaydırılır.
    const shift = (min: number, max: number, from: number, to: number): number => {
        const whole = min < from ? Math.ceil((from - min) / unit) * unit
            : max > to ? -Math.ceil((max - to) / unit) * unit : 0;

        if (min + whole >= from && max + whole <= to) {
            return whole;
        }

        return min < from ? from - min : max > to ? to - max : 0;
    };

    originX += shift(bounds.minX, bounds.maxX, visible.minX, visible.maxX);
    originY += shift(bounds.minY, bounds.maxY, visible.minY, visible.maxY);

    return make(originX, originY, unit, extent);

}

type AxesExtentInput = { left: number; right: number; up: number; down: number };

/** Her eksende alana sığan kadar birim (istenenden çok değil); sağ ve üst en az 1, dört bölgede sol ve alt da. */
function fitExtent(wanted: AxesExtentInput, unit: number, visible?: VisibleArea): AxesExtentInput {

    if (visible === undefined) {
        return { ...wanted };
    }

    const four = wanted.left > 0;
    const across = (visible.maxX - visible.minX) / unit - NEGATIVE_ROOM - POSITIVE_ROOM;
    const along = (visible.maxY - visible.minY) / unit - NEGATIVE_ROOM - POSITIVE_ROOM;
    const split = (room: number, wantedNegative: number, wantedPositive: number): [number, number] => {
        const total = Math.max(four ? 2 : 1, Math.floor(room));

        if (!four) {
            return [0, Math.min(wantedPositive, total)];
        }

        const negative = Math.min(wantedNegative, Math.floor(total / 2));
        const positive = Math.min(wantedPositive, total - negative);

        return [Math.max(1, negative), Math.max(1, positive)];
    };
    const [left, right] = split(across, wanted.left, wanted.right);
    const [down, up] = split(along, wanted.down, wanted.up);

    return { left, right, up, down };

}

function sameExtent(a: AxesExtentInput, b: AxesExtentInput): boolean {

    return a.left === b.left && a.right === b.right && a.up === b.up && a.down === b.down;

}

/**
 * Sürükleme: eksenler sürüklenen dikdörtgeni doldurur. Dört bölgede başlangıç ortada, I. bölgede sol altta; ikisi de
 * kare köşesine oturur. Her yön en az 1 birim.
 */
export function createDraggedAxes(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    preferences: AxesPreferences
): CoordinateAxes {

    const unit = AXES_GRID_STEP;
    const minX = Math.min(startX, endX);
    const maxX = Math.max(startX, endX);
    const minY = Math.min(startY, endY);
    const maxY = Math.max(startY, endY);

    if (preferences.firstQuadrant) {
        const originX = snapToAxesGrid(minX);
        const originY = snapToAxesGrid(maxY);

        return new CoordinateAxes(originX, originY, unit, {
            left: 0,
            right: fit(maxX - originX, unit),
            up: fit(originY - minY, unit),
            down: 0
        }, preferences.numbers, preferences.grid, preferences.axes);
    }

    const originX = snapToAxesGrid((minX + maxX) / 2);
    const originY = snapToAxesGrid((minY + maxY) / 2);

    return new CoordinateAxes(originX, originY, unit, {
        left: fit(originX - minX, unit),
        right: fit(maxX - originX, unit),
        up: fit(originY - minY, unit),
        down: fit(maxY - originY, unit)
    }, preferences.numbers, preferences.grid, preferences.axes);

}
