// Çizgiyle Top oyununun fiziği (kullanıcı kararı 2026-12-26): DOM'suz, belirlenimci. Top yerçekimiyle düşer, çizgi
// parçalarına (oyuncunun çizgileri ve bölümün duvarları) çarpıp seker ya da üstlerinde yuvarlanır. Sabit adım
// (1/240 sn): hızlı top ince çizginin içinden geçmez, aynı çizim her cihazda aynı sonucu verir. Alan 1000 × 1000 sanal
// birim, y aşağı.

export type Vec = { x: number; y: number };

export type Rect = { x: number; y: number; width: number; height: number };

/** Hedef sepet: ortası `x`, tabanı `y`; iki yan duvar ve taban. İç alanı topun girmesi gereken yer. */
export type Cup = { x: number; y: number; width: number; height: number };

export type Level = {
    name: string;
    ball: Vec;
    cup: Cup;
    /** Mürekkep: çizilebilecek toplam çizgi boyu (sanal birim). */
    ink: number;
    stars: Vec[];
    /** Sabit duvarlar: çizgi parçaları. */
    walls?: Array<[Vec, Vec]>;
    /** Çizim yapılamayan alanlar (top içlerinden geçer). */
    zones?: Rect[];
};

export type Segment = { a: Vec; b: Vec; half: number };

export type RunState = "running" | "won" | "lost";

export const AREA = 1000;
export const STEP = 1 / 240;
export const BALL_RADIUS = 18;
export const LINE_HALF = 5;
export const WALL_HALF = 6;
export const STAR_RADIUS = 22;
const GRAVITY = 1500;
const RESTITUTION = 0.35;
// Yavaş çarpmada sekme yok (yuvarlanırken titremesin).
const BOUNCE_THRESHOLD = 80;
// Temas hâlinde teğet hızın saniyedeki kaybı (oranı).
const FRICTION = 0.35;
const MAX_SPEED = 2600;
// Bu süre boyunca neredeyse durursa ya da toplam süre dolarsa kaybedilir.
const STOP_SPEED = 12;
const STOP_TIME = 1.5;
const MAX_TIME = 20;
// Sepete girince kazanmak için içinde kalma süresi.
const WIN_TIME = 0.25;

/** Sepetin duvarları: sol, taban, sağ. */
export function cupWalls(cup: Cup): Array<[Vec, Vec]> {

    const left = cup.x - cup.width / 2;
    const right = cup.x + cup.width / 2;
    const top = cup.y - cup.height;

    return [
        [{ x: left, y: top }, { x: left, y: cup.y }],
        [{ x: left, y: cup.y }, { x: right, y: cup.y }],
        [{ x: right, y: cup.y }, { x: right, y: top }]
    ];

}

export class BallWorld {

    public readonly position: Vec;
    public readonly velocity: Vec = { x: 0, y: 0 };
    public readonly collected: boolean[];
    public time = 0;
    public state: RunState = "running";
    private readonly segments: Segment[];
    private readonly level: Level;
    private stoppedFor = 0;
    private insideFor = 0;

    constructor(level: Level, lines: readonly (readonly Vec[])[]) {

        this.level = level;
        this.position = { ...level.ball };
        this.collected = level.stars.map(() => false);
        this.segments = [
            ...[...(level.walls ?? []), ...cupWalls(level.cup)].map(([a, b]) => ({ a, b, half: WALL_HALF })),
            // Yan kenarlar duvardır; alt kenar açık (düşen top kaybeder).
            { a: { x: 0, y: -AREA }, b: { x: 0, y: AREA }, half: WALL_HALF },
            { a: { x: AREA, y: -AREA }, b: { x: AREA, y: AREA }, half: WALL_HALF }
        ];

        for (const line of lines) {
            for (let index = 1; index < line.length; index++) {
                this.segments.push({ a: line[index - 1], b: line[index], half: LINE_HALF });
            }

            // Tek noktalı çizgi (dokunuş) küçük bir çivi gibidir.
            if (line.length === 1) {
                this.segments.push({ a: line[0], b: line[0], half: LINE_HALF });
            }
        }

    }

    /** Bir adım ilerler; durumu döner. */
    public step(): RunState {

        if (this.state !== "running") {
            return this.state;
        }

        const dt = STEP;
        this.time += dt;
        this.velocity.y += GRAVITY * dt;
        const speed = Math.hypot(this.velocity.x, this.velocity.y);

        if (speed > MAX_SPEED) {
            this.velocity.x *= MAX_SPEED / speed;
            this.velocity.y *= MAX_SPEED / speed;
        }

        this.position.x += this.velocity.x * dt;
        this.position.y += this.velocity.y * dt;

        // Her turda en derin temas çözülür: sık noktalı bir çizgide komşu parçanın ucu (eğik normal)
        // gerçek yüzey temasından önce gelmesin; köşelerde ikinci, üçüncü tur öbür çizgiyi çözer.
        for (let pass = 0; pass < 4; pass++) {
            const segment = this.deepestContact();

            if (segment === undefined) {
                break;
            }

            this.collide(segment, dt);
        }

        this.level.stars.forEach((star, index) => {
            if (!this.collected[index] &&
                Math.hypot(star.x - this.position.x, star.y - this.position.y) <= BALL_RADIUS + STAR_RADIUS) {
                this.collected[index] = true;
            }
        });

        const cup = this.level.cup;
        const inside = Math.abs(this.position.x - cup.x) < cup.width / 2 &&
            this.position.y > cup.y - cup.height && this.position.y < cup.y;
        this.insideFor = inside ? this.insideFor + dt : 0;

        if (this.insideFor >= WIN_TIME) {
            this.state = "won";

            return this.state;
        }

        const moving = Math.hypot(this.velocity.x, this.velocity.y) > STOP_SPEED;
        this.stoppedFor = moving ? 0 : this.stoppedFor + dt;

        if (this.position.y > AREA + BALL_RADIUS * 3 || this.stoppedFor >= STOP_TIME || this.time >= MAX_TIME) {
            this.state = "lost";
        }

        return this.state;

    }

    /** Sonuca kadar koşturur (testler ve çözüm denetimi). */
    public run(): RunState {

        while (this.step() === "running") {
            // adım adım
        }

        return this.state;

    }

    public starCount(): number {

        return this.collected.filter(Boolean).length;

    }

    private deepestContact(): Segment | undefined {

        let deepest: Segment | undefined;
        let depth = 1e-9;

        for (const segment of this.segments) {
            const closest = closestPoint(this.position, segment.a, segment.b);
            const overlap = BALL_RADIUS + segment.half - Math.hypot(this.position.x - closest.x, this.position.y - closest.y);

            if (overlap > depth) {
                depth = overlap;
                deepest = segment;
            }
        }

        return deepest;

    }

    private collide(segment: Segment, dt: number): void {

        const closest = closestPoint(this.position, segment.a, segment.b);
        let nx = this.position.x - closest.x;
        let ny = this.position.y - closest.y;
        const distance = Math.hypot(nx, ny);
        const minimum = BALL_RADIUS + segment.half;

        if (distance >= minimum) {
            return;
        }

        if (distance === 0) {
            // Tam çizginin üstünde: çizgiye dik yukarı it.
            const dx = segment.b.x - segment.a.x;
            const dy = segment.b.y - segment.a.y;
            const length = Math.hypot(dx, dy) || 1;
            nx = dy / length;
            ny = -dx / length;

            if (ny > 0) {
                nx = -nx;
                ny = -ny;
            }
        } else {
            nx /= distance;
            ny /= distance;
        }

        this.position.x += nx * (minimum - distance);
        this.position.y += ny * (minimum - distance);
        const normal = this.velocity.x * nx + this.velocity.y * ny;

        if (normal < 0) {
            const bounce = -normal > BOUNCE_THRESHOLD ? RESTITUTION : 0;
            this.velocity.x -= (1 + bounce) * normal * nx;
            this.velocity.y -= (1 + bounce) * normal * ny;
        }

        // Teğet sürtünme.
        const tangent = this.velocity.x * -ny + this.velocity.y * nx;
        const loss = tangent * Math.min(1, FRICTION * dt);
        this.velocity.x -= loss * -ny;
        this.velocity.y -= loss * nx;

    }

}

export function closestPoint(point: Vec, a: Vec, b: Vec): Vec {

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));

    return { x: a.x + t * dx, y: a.y + t * dy };

}

export function lineLength(points: readonly Vec[]): number {

    let length = 0;

    for (let index = 1; index < points.length; index++) {
        length += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
    }

    return length;

}

export function insideRect(point: Vec, rect: Rect): boolean {

    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;

}

// --- Çizim: mürekkep ve yasak alanlar ---

/** Bu kadar yakın noktalar atlanır (sanal birim). */
export const MIN_POINT_GAP = 6;

/**
 * Çizilen çizgiye nokta ekler: mürekkep biterse çizgi kalan mürekkep kadar uzar ve durur; yasak alana girerse durur.
 * Döner: eklendi mi, harcanan mürekkep, çizgi bitti mi.
 */
export function extendLine(
    line: Vec[], point: Vec, inkLeft: number, zones: readonly Rect[]
): { used: number; done: boolean } {

    if (zones.some((zone) => insideRect(point, zone))) {
        return { used: 0, done: true };
    }

    const last = line[line.length - 1];

    if (last === undefined) {
        line.push({ ...point });

        return { used: 0, done: false };
    }

    const gap = Math.hypot(point.x - last.x, point.y - last.y);

    if (gap < MIN_POINT_GAP) {
        return { used: 0, done: false };
    }

    if (gap <= inkLeft) {
        line.push({ ...point });

        return { used: gap, done: false };
    }

    if (inkLeft > 0) {
        const ratio = inkLeft / gap;
        line.push({ x: last.x + (point.x - last.x) * ratio, y: last.y + (point.y - last.y) * ratio });
    }

    return { used: Math.max(0, inkLeft), done: true };

}
