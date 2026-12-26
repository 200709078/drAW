import { Point } from "./Point";

export class Stroke {

    private readonly points: Point[];
    private readonly color: string;
    private readonly lineWidth: number;
    private readonly opacity: number;
    private readonly shape: boolean;
    // Şekil çizgisinin (iki noktalı düz çizgi) uçlarındaki dolu ok ucu (kullanıcı kararı 2026-12-26); başka çizgilerde
    // çizilmez.
    private arrowStart: boolean;
    private arrowEnd: boolean;

    constructor(
        color: string = "#111827",
        lineWidth: number = 6,
        opacity: number = 1,
        shape: boolean = false
    ) {

        this.points = [];
        this.color = color;
        this.lineWidth = lineWidth;
        this.opacity = opacity;
        this.shape = shape;
        this.arrowStart = false;
        this.arrowEnd = false;

    }

    public addPoint(point: Point): void {

        this.points.push(point);

    }

    public getPoints(): readonly Point[] {

        return this.points;

    }

    public setPoints(points: readonly Point[]): void {

        this.points.length = 0;
        this.points.push(...points);

    }

    public getColor(): string {

        return this.color;

    }

    public getLineWidth(): number {

        return this.lineWidth;

    }

    public getOpacity(): number {

        return this.opacity;

    }

    public isShape(): boolean {

        return this.shape;

    }

    public hasArrowStart(): boolean {

        return this.arrowStart;

    }

    public hasArrowEnd(): boolean {

        return this.arrowEnd;

    }

    public setArrows(start: boolean, end: boolean): void {

        this.arrowStart = start;
        this.arrowEnd = end;

    }

    /** Ok ucu çizilecek mi: yalnız iki noktalı şekil çizgisi (Sihirli Kalem'in ve eski Çizgi aracının çizgisi). */
    public isArrowLine(): boolean {

        return this.shape && this.points.length === 2;

    }

    public translate(deltaX: number, deltaY: number): void {

        for (let index = 0; index < this.points.length; index++) {
            const point = this.points[index];

            this.points[index] = new Point(
                point.getX() + deltaX,
                point.getY() + deltaY,
                point.getPressure(),
                point.getTimestamp()
            );
        }

    }

}
