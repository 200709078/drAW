/**
 * Koordinat eksenleri (kullanıcı isteği 2026-12-24, kararlar 2026-12-25): tek parça bir nesne. Çizimde yalnız başlangıç
 * noktası, birim, dört yöndeki uzunluk (tam birim) ve seçenekler saklanır; oklar, çentikler, sayılar ve ızgara her
 * çizimde bunlardan yeniden çizilir (`renderers/drawCoordinateAxes.ts`). Eski sürümler bu nesneyi tanımaz, yok sayar.
 */

/** Kareli zeminin karesi: yeni eksenlerin birimi ve başlangıcın oturduğu adım. */
export const AXES_GRID_STEP = 50;
export const AXES_DEFAULT_EXTENT = 5;
export const AXES_MAX_EXTENT = 40;
export const AXES_MIN_UNIT = 10;
export const AXES_MAX_UNIT = 400;

/** Her yöndeki uzunluk, birim sayısı. Sağ ve yukarı en az 1; sol ve aşağı 0 olabilir (I. bölge). */
export type AxesExtent = {
    left: number;
    right: number;
    up: number;
    down: number;
};

export type AxesBounds = {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
};

// Eksenin son çentikten sonra okun ucuna kadar uzadığı pay (birim cinsinden).
const AXIS_OVERHANG = 0.5;
// Sınır kutusunun okun ucundan ve "x", "y" yazılarından sonraki payı.
const LABEL_ROOM = 0.6;
// Sol ve alt uçtaki okun ucundan sonra sınır kutusuna kalan pay: ok, seçimin tutamacının altında kalmasın.
const NEGATIVE_ARROW_ROOM = 0.25;
// Sol ve altta başlangıçtan ya da son çentikten sonra kalan yer: ok ucu ve payı; başlangıç kenardayken "O" ile y sayıları
// da buraya sığar (en genişi "−10" gibi, ~0,72 birim). İkisi eşit olduğu için O kenara kayınca tutucu büyümez
// (kullanıcı bildirimi, 2026-12-25; eskiden O kenardayken 0,8 birimdi).
const NEGATIVE_ROOM = AXIS_OVERHANG + NEGATIVE_ARROW_ROOM;

export function snapToAxesGrid(value: number): number {

    return Math.round(value / AXES_GRID_STEP) * AXES_GRID_STEP;

}

function clampInteger(value: number, min: number, max: number): number {

    const rounded = Number.isFinite(value) ? Math.round(value) : min;

    return Math.max(min, Math.min(rounded, max));

}

export function normalizeExtent(extent: AxesExtent): AxesExtent {

    return {
        left: clampInteger(extent.left, 0, AXES_MAX_EXTENT),
        right: clampInteger(extent.right, 1, AXES_MAX_EXTENT),
        up: clampInteger(extent.up, 1, AXES_MAX_EXTENT),
        down: clampInteger(extent.down, 0, AXES_MAX_EXTENT)
    };

}

function distanceToSegment(
    x: number, y: number, x1: number, y1: number, x2: number, y2: number
): number {

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));

    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));

}

export class CoordinateAxes {

    private originX: number;
    private originY: number;
    private unit: number;
    private extent: AxesExtent;
    private showNumbers: boolean;
    private showGrid: boolean;
    // Eksen çizgileri, oklar, çentikler, yazılar ve sayılar (kullanıcı isteği 2026-12-25). Gizliyken yalnız ızgara
    // görünür; ikisi birden gizlenemez (SelectionTool), görünmez nesne kalmasın.
    private showAxes: boolean;

    constructor(
        originX: number,
        originY: number,
        unit: number = AXES_GRID_STEP,
        extent: AxesExtent = {
            left: AXES_DEFAULT_EXTENT, right: AXES_DEFAULT_EXTENT, up: AXES_DEFAULT_EXTENT, down: AXES_DEFAULT_EXTENT
        },
        showNumbers: boolean = false,
        showGrid: boolean = false,
        showAxes: boolean = true
    ) {

        this.originX = originX;
        this.originY = originY;
        this.unit = Math.max(AXES_MIN_UNIT, Math.min(unit, AXES_MAX_UNIT));
        this.extent = normalizeExtent(extent);
        this.showNumbers = showNumbers;
        this.showGrid = showGrid;
        this.showAxes = showAxes || !showGrid;

    }

    public getOriginX(): number {

        return this.originX;

    }

    public getOriginY(): number {

        return this.originY;

    }

    public getUnit(): number {

        return this.unit;

    }

    public getExtent(): AxesExtent {

        return { ...this.extent };

    }

    public getShowNumbers(): boolean {

        return this.showNumbers;

    }

    public getShowGrid(): boolean {

        return this.showGrid;

    }

    /** Yalnız I. bölge: başlangıcın solunda ve altında eksen yok. */
    public isFirstQuadrant(): boolean {

        return this.extent.left === 0 && this.extent.down === 0;

    }

    public translate(deltaX: number, deltaY: number): void {

        this.originX += deltaX;
        this.originY += deltaY;

    }

    public setOrigin(x: number, y: number): void {

        this.originX = x;
        this.originY = y;

    }

    public setUnit(unit: number): void {

        this.unit = Math.max(AXES_MIN_UNIT, Math.min(unit, AXES_MAX_UNIT));

    }

    public setExtent(extent: AxesExtent): void {

        this.extent = normalizeExtent(extent);

    }

    public setShowNumbers(show: boolean): void {

        this.showNumbers = show;

    }

    public setShowGrid(show: boolean): void {

        this.showGrid = show;

    }

    public getShowAxes(): boolean {

        return this.showAxes;

    }

    public setShowAxes(show: boolean): void {

        this.showAxes = show;

    }

    /** Dört bölgeye geçince sol ve aşağı, sağ ve yukarı kadar açılır; I. bölgeye geçince kapanır. */
    public setFirstQuadrant(first: boolean): void {

        this.extent = first
            ? { ...this.extent, left: 0, down: 0 }
            : { ...this.extent, left: this.extent.right, down: this.extent.up };

    }

    /** x ekseni: soldaki ucu (sol yoksa başlangıç) ile okun ucu arası. */
    public getXAxis(): { x1: number; x2: number; y: number } {

        const { left, right } = this.extent;

        return {
            x1: this.originX - (left > 0 ? left + AXIS_OVERHANG : 0) * this.unit,
            x2: this.originX + (right + AXIS_OVERHANG) * this.unit,
            y: this.originY
        };

    }

    /** y ekseni: alttaki ucu (aşağı yoksa başlangıç) ile yukarıdaki okun ucu arası. */
    public getYAxis(): { x: number; y1: number; y2: number } {

        const { up, down } = this.extent;

        return {
            x: this.originX,
            y1: this.originY + (down > 0 ? down + AXIS_OVERHANG : 0) * this.unit,
            y2: this.originY - (up + AXIS_OVERHANG) * this.unit
        };

    }

    /** Oklar, yazılar ve sayılar dahil kapladığı alan (seçim kutusu ve tutamaçlar). */
    public getBounds(): AxesBounds {

        const { left, right, up, down } = this.extent;
        const unit = this.unit;

        return {
            minX: this.originX - (left + NEGATIVE_ROOM) * unit,
            maxX: this.originX + (right + LABEL_ROOM) * unit,
            minY: this.originY - (up + LABEL_ROOM) * unit,
            maxY: this.originY + (down + NEGATIVE_ROOM) * unit
        };

    }

    /**
     * Eksen çizgilerinden birine yakın mı (içteki boş alan sayılmaz; oraya çizilenler seçilebilsin). Eksenler gizliyken
     * görünen ızgara çizgilerinden biri.
     */
    public hitTest(x: number, y: number, tolerance: number): boolean {

        if (!this.showAxes) {
            return this.gridLines().some((line) =>
                distanceToSegment(x, y, line.x1, line.y1, line.x2, line.y2) <= tolerance);
        }

        const xAxis = this.getXAxis();
        const yAxis = this.getYAxis();

        return distanceToSegment(x, y, xAxis.x1, xAxis.y, xAxis.x2, xAxis.y) <= tolerance ||
            distanceToSegment(x, y, yAxis.x, yAxis.y1, yAxis.x, yAxis.y2) <= tolerance;

    }

    /** Seçim dikdörtgeni eksen çizgilerinden (eksenler gizliyken ızgara çizgilerinden) birini kesiyor mu. */
    public intersectsRect(minX: number, minY: number, maxX: number, maxY: number): boolean {

        if (!this.showAxes) {
            return this.gridLines().some((line) =>
                Math.max(line.x1, line.x2) >= minX && Math.min(line.x1, line.x2) <= maxX &&
                Math.max(line.y1, line.y2) >= minY && Math.min(line.y1, line.y2) <= maxY);
        }

        const xAxis = this.getXAxis();
        const yAxis = this.getYAxis();
        const crossesX = xAxis.y >= minY && xAxis.y <= maxY &&
            Math.max(xAxis.x1, xAxis.x2) >= minX && Math.min(xAxis.x1, xAxis.x2) <= maxX;
        const crossesY = yAxis.x >= minX && yAxis.x <= maxX &&
            Math.max(yAxis.y1, yAxis.y2) >= minY && Math.min(yAxis.y1, yAxis.y2) <= maxY;

        return crossesX || crossesY;

    }

    /** Izgaranın dikey ve yatay çizgileri (her birimde, eksenlerin kapladığı dikdörtgende). */
    public gridLines(): Array<{ x1: number; y1: number; x2: number; y2: number }> {

        const { left, right, up, down } = this.extent;
        const unit = this.unit;
        const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
        const top = this.originY - up * unit;
        const bottom = this.originY + down * unit;
        const leftX = this.originX - left * unit;
        const rightX = this.originX + right * unit;

        for (let index = -left; index <= right; index++) {
            const x = this.originX + index * unit;
            lines.push({ x1: x, y1: top, x2: x, y2: bottom });
        }

        for (let index = -down; index <= up; index++) {
            const y = this.originY - index * unit;
            lines.push({ x1: leftX, y1: y, x2: rightX, y2: y });
        }

        return lines;

    }

    public clone(): CoordinateAxes {

        return new CoordinateAxes(
            this.originX,
            this.originY,
            this.unit,
            this.getExtent(),
            this.showNumbers,
            this.showGrid,
            this.showAxes
        );

    }

    public toJSON(): Record<string, unknown> {

        return {
            originX: this.originX,
            originY: this.originY,
            unit: this.unit,
            extent: this.getExtent(),
            numbers: this.showNumbers,
            grid: this.showGrid,
            axes: this.showAxes
        };

    }

    /** Dosyadan okur; bozuk kaydı null döndürür (o eksen atlanır, çizimin geri kalanı açılır). */
    public static fromJSON(value: unknown): CoordinateAxes | null {

        if (typeof value !== "object" || value === null) {
            return null;
        }

        const record = value as Record<string, unknown>;
        const extent = record.extent as Record<string, unknown> | null | undefined;
        const finite = (item: unknown): item is number => typeof item === "number" && Number.isFinite(item);

        if (!finite(record.originX) || !finite(record.originY) || !finite(record.unit) ||
            typeof extent !== "object" || extent === null ||
            !finite(extent.left) || !finite(extent.right) || !finite(extent.up) || !finite(extent.down)) {
            return null;
        }

        return new CoordinateAxes(
            record.originX,
            record.originY,
            record.unit,
            { left: extent.left, right: extent.right, up: extent.up, down: extent.down },
            record.numbers === true,
            record.grid === true,
            // Alan yoksa eksenler görünür.
            record.axes !== false
        );

    }

}
