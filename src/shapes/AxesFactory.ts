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

/**
 * Dokunma: başlangıç dokunulan yerde (kare köşesine oturur), her yöne 5 birim; I. bölgede yalnız sağa ve yukarı.
 */
export function createTappedAxes(x: number, y: number, preferences: AxesPreferences): CoordinateAxes {

    const extent = preferences.firstQuadrant
        ? { left: 0, right: AXES_DEFAULT_EXTENT, up: AXES_DEFAULT_EXTENT, down: 0 }
        : { left: AXES_DEFAULT_EXTENT, right: AXES_DEFAULT_EXTENT, up: AXES_DEFAULT_EXTENT, down: AXES_DEFAULT_EXTENT };

    return new CoordinateAxes(
        snapToAxesGrid(x),
        snapToAxesGrid(y),
        AXES_GRID_STEP,
        extent,
        preferences.numbers,
        preferences.grid,
        preferences.axes
    );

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
