import "./ballgame.css";
import { LEVELS } from "./levels";
import {
    AREA,
    BALL_RADIUS,
    BallWorld,
    LINE_HALF,
    STAR_RADIUS,
    STEP,
    WALL_HALF,
    cupWalls,
    extendLine,
    lineLength,
    type Level,
    type Vec
} from "./physics";

// Çizgiyle Top (kullanıcı kararı 2026-12-26): top yukarıdan düşer, oyuncu sınırlı mürekkeple çizgiler çizip topu sepete
// yönlendirir; 12 bölüm. drAW'ın çiziminden ayrı, tam ekran bir katman: çizime, geri al geçmişine ve otomatik kayda
// dokunmaz. `.modal-backdrop` + `.modal__close` olduğundan Android geri tuşu kapatır. Araç çubuğundaki düğmeye basınca
// yüklenir (ayrı parça). İlerleme cihazda (`draw:ballgame`). İnternet, izin, reklam yok.

const PROGRESS_KEY = "draw:ballgame";
// Bir karede en çok bu kadar adım (sekme uyandığında top ışınlanmasın).
const MAX_STEPS_PER_FRAME = 24;

const ICONS = {
    levels: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    undo: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,
    clear: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>`,
    play: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>`,
    stop: `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>`
};

type Progress = { stars: number[] };

let openRoot: HTMLDivElement | null = null;

export function isBallGameOpen(): boolean {

    return openRoot !== null;

}

function loadProgress(): Progress {

    try {
        const parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "null") as unknown;

        if (typeof parsed === "object" && parsed !== null && Array.isArray((parsed as Progress).stars)) {
            const stars = (parsed as Progress).stars.slice(0, LEVELS.length)
                .map((value) => typeof value === "number" && value >= 0 && value <= 3 ? Math.floor(value) : -1);

            while (stars.length < LEVELS.length) {
                stars.push(-1);
            }

            return { stars };
        }
    } catch {
        // Bozuk kayıt: baştan.
    }

    return { stars: LEVELS.map(() => -1) };

}

function saveProgress(progress: Progress): void {

    try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
        // Depolama kapalıysa ilerleme yalnız bu açılışta kalır.
    }

}

/** Açılabilir mi: ilk bölüm hep, sonrakiler bir öncekini geçince. */
function isUnlocked(progress: Progress, index: number): boolean {

    return index === 0 || progress.stars[index - 1] >= 0;

}

function starText(count: number): string {

    return "★".repeat(count) + "☆".repeat(3 - count);

}

export function openBallGame(): void {

    if (openRoot !== null) {
        return;
    }

    const progress = loadProgress();
    let levelIndex = Math.max(0, progress.stars.findIndex((stars, index) => stars < 0 && isUnlocked(progress, index)));
    let level: Level = LEVELS[levelIndex];
    let lines: Vec[][] = [];
    let drawing: { pointerId: number; line: Vec[]; done: boolean } | null = null;
    let world: BallWorld | null = null;
    let frame = 0;
    let lastTime = 0;
    let carried = 0;
    let board = { left: 0, top: 0, size: 1 };

    // --- Yapı ---

    const root = document.createElement("div");
    root.className = "modal-backdrop ballgame";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Çizgiyle Top");

    const bar = document.createElement("div");
    bar.className = "ballgame__bar";
    const title = document.createElement("div");
    title.className = "ballgame__title";
    const ink = document.createElement("div");
    ink.className = "ballgame__ink";
    ink.title = "Mürekkep";
    ink.setAttribute("role", "meter");
    ink.setAttribute("aria-label", "Mürekkep");
    ink.setAttribute("aria-valuemin", "0");
    ink.setAttribute("aria-valuemax", "100");
    const inkFill = document.createElement("span");
    ink.append(inkFill);

    const button = (label: string, icon: string, extra = ""): HTMLButtonElement => {
        const element = document.createElement("button");
        element.type = "button";
        element.className = `ballgame__button ${extra}`.trim();
        element.title = label;
        element.setAttribute("aria-label", label);
        element.innerHTML = icon;
        return element;
    };
    const levelsButton = button("Bölümler", ICONS.levels);
    const undoButton = button("Son Çizgiyi Geri Al", ICONS.undo);
    const clearButton = button("Çizgileri Temizle", ICONS.clear);
    const playButton = button("Topu Bırak", ICONS.play, "ballgame__button--play");
    const closeButton = button("Kapat", "×", "modal__close ballgame__close");
    bar.append(title, ink, levelsButton, undoButton, clearButton, playButton, closeButton);

    const stage = document.createElement("div");
    stage.className = "ballgame__stage";
    const canvas = document.createElement("canvas");
    canvas.className = "ballgame__canvas";
    const message = document.createElement("div");
    message.className = "ballgame__message";
    message.hidden = true;
    const levelsPanel = document.createElement("div");
    levelsPanel.className = "ballgame__levels";
    levelsPanel.hidden = true;
    stage.append(canvas, message, levelsPanel);
    root.append(bar, stage);

    const context = canvas.getContext("2d");

    // --- Durum ---

    const inkUsed = (): number => lines.reduce((sum, line) => sum + lineLength(line), 0);

    const updateBar = (): void => {
        const best = progress.stars[levelIndex];
        title.innerHTML = "";
        const name = document.createElement("strong");
        name.textContent = `${levelIndex + 1}. ${level.name}`;
        const stars = document.createElement("span");
        stars.className = "ballgame__stars";
        const collected = world?.starCount() ?? 0;
        stars.textContent = starText(world !== null ? collected : Math.max(0, best));
        stars.title = world !== null ? "Toplanan yıldızlar" : best >= 0 ? "En iyi sonuç" : "Henüz geçilmedi";
        title.append(name, stars);
        const left = Math.max(0, 1 - inkUsed() / level.ink);
        inkFill.style.width = `${left * 100}%`;
        ink.setAttribute("aria-valuenow", String(Math.round(left * 100)));
        ink.classList.toggle("ballgame__ink--low", left < 0.15);
        const running = world !== null && world.state === "running";
        playButton.innerHTML = running ? ICONS.stop : ICONS.play;
        playButton.title = running ? "Durdur" : "Topu Bırak";
        playButton.setAttribute("aria-label", playButton.title);
        undoButton.disabled = running || lines.length === 0;
        clearButton.disabled = running || lines.length === 0;
    };

    const showMessage = (text: string, actions: Array<[string, () => void]>): void => {
        message.innerHTML = "";
        const paragraph = document.createElement("p");
        paragraph.textContent = text;
        const row = document.createElement("div");
        row.className = "ballgame__actions";

        for (const [label, action] of actions) {
            const element = document.createElement("button");
            element.type = "button";
            element.textContent = label;
            element.addEventListener("click", action);
            row.append(element);
        }

        message.append(paragraph, row);
        message.hidden = false;
        row.querySelector("button")?.focus();
    };

    const hideMessage = (): void => {
        message.hidden = true;
    };

    const stopRun = (): void => {
        cancelAnimationFrame(frame);
        frame = 0;
        world = null;
        hideMessage();
        updateBar();
        render();
    };

    const startLevel = (index: number): void => {
        cancelAnimationFrame(frame);
        frame = 0;
        levelIndex = index;
        level = LEVELS[index];
        lines = [];
        drawing = null;
        world = null;
        hideLevels();
        hideMessage();
        updateBar();
        render();
    };

    const finish = (): void => {
        if (world === null) {
            return;
        }

        if (world.state === "won") {
            const stars = world.starCount();
            progress.stars[levelIndex] = Math.max(progress.stars[levelIndex], stars);
            saveProgress(progress);
            const next = levelIndex + 1 < LEVELS.length ? levelIndex + 1 : null;
            showMessage(`Harika! ${starText(stars)}`, [
                ...(next !== null ? [["Sonraki Bölüm", () => startLevel(next)] as [string, () => void]] : []),
                ["Tekrar", stopRun],
                ...(next === null ? [["Bölümler", showLevels] as [string, () => void]] : [])
            ]);
        } else {
            showMessage("Olmadı, bir daha dene.", [["Tekrar", stopRun]]);
        }

        updateBar();
    };

    const tick = (now: number): void => {
        frame = 0;

        if (world === null || world.state !== "running") {
            return;
        }

        carried += Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;
        let steps = 0;

        while (carried >= STEP && steps < MAX_STEPS_PER_FRAME && world.step() === "running") {
            carried -= STEP;
            steps++;
        }

        updateBar();
        render();

        if (world.state === "running") {
            frame = requestAnimationFrame(tick);
        } else {
            finish();
        }
    };

    const play = (): void => {
        if (world !== null && world.state === "running") {
            stopRun();

            return;
        }

        // Biten denemenin kartı açıkken ▶: kart kapanır, top baştan yeniden bırakılır.
        if (world !== null) {
            stopRun();
        }

        hideLevels();
        hideMessage();
        world = new BallWorld(level, lines);
        lastTime = performance.now();
        carried = 0;
        updateBar();
        frame = requestAnimationFrame(tick);
    };

    // Kapalı panel boşaltılır: içindeki kapatma düğmesi geri tuşunu yakalamasın.
    function hideLevels(): void {
        levelsPanel.hidden = true;
        levelsPanel.replaceChildren();
    }

    function showLevels(): void {
        cancelAnimationFrame(frame);
        frame = 0;
        world = null;
        hideMessage();
        levelsPanel.innerHTML = "";
        const header = document.createElement("div");
        header.className = "ballgame__levels-header";
        const heading = document.createElement("p");
        heading.className = "ballgame__levels-title";
        heading.textContent = "Bölümler";
        // Kapatma düğmesi: Android geri tuşu en sondaki .modal__close'a basar, böylece önce panel kapanır.
        const shut = button("Bölümleri Kapat", "×", "modal__close ballgame__levels-close");
        shut.addEventListener("click", () => {
            hideLevels();
            render();
        });
        header.append(heading, shut);
        const grid = document.createElement("div");
        grid.className = "ballgame__grid";

        LEVELS.forEach((item, index) => {
            const element = document.createElement("button");
            element.type = "button";
            const unlocked = isUnlocked(progress, index);
            element.disabled = !unlocked;
            element.classList.toggle("ballgame__level--current", index === levelIndex);
            const best = progress.stars[index];
            element.innerHTML = `<strong>${index + 1}</strong><span>${item.name}</span><em>${unlocked ? starText(Math.max(0, best)) : "🔒"}</em>`;
            element.setAttribute("aria-label", `${index + 1}. bölüm, ${item.name}${unlocked ? "" : ", kilitli"}`);
            element.addEventListener("click", () => startLevel(index));
            grid.append(element);
        });

        levelsPanel.append(header, grid);
        levelsPanel.hidden = false;
        updateBar();
        render();
        grid.querySelector<HTMLButtonElement>(".ballgame__level--current")?.focus();
    }

    // --- Çizim ---

    const resize = (): void => {
        const rect = stage.getBoundingClientRect();
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.max(1, Math.round(rect.width * ratio));
        canvas.height = Math.max(1, Math.round(rect.height * ratio));
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        const size = Math.max(1, Math.min(rect.width, rect.height) - 16);
        board = { left: (rect.width - size) / 2, top: (rect.height - size) / 2, size };
        render();
    };

    function render(): void {
        if (context === null) {
            return;
        }

        const ratio = window.devicePixelRatio || 1;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        const scale = board.size / AREA;
        context.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * board.left, ratio * board.top);
        const unit = 1 / scale;

        // Kâğıt ve ince kareler.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, AREA, AREA);
        context.strokeStyle = "#e5e7eb";
        context.lineWidth = unit;
        context.beginPath();

        for (let step = 50; step < AREA; step += 50) {
            context.moveTo(step, 0);
            context.lineTo(step, AREA);
            context.moveTo(0, step);
            context.lineTo(AREA, step);
        }

        context.stroke();

        // Çizilmez alanlar: taralı.
        for (const zone of level.zones ?? []) {
            context.save();
            context.beginPath();
            context.rect(zone.x, zone.y, zone.width, zone.height);
            context.fillStyle = "rgb(239 68 68 / 8%)";
            context.fill();
            context.clip();
            context.strokeStyle = "rgb(239 68 68 / 30%)";
            context.lineWidth = 3;
            context.beginPath();

            for (let offset = -zone.height; offset < zone.width; offset += 28) {
                context.moveTo(zone.x + offset, zone.y + zone.height);
                context.lineTo(zone.x + offset + zone.height, zone.y);
            }

            context.stroke();
            context.restore();
        }

        // Sepetin içi, duvarlar ve sepet.
        const cup = level.cup;
        context.fillStyle = "rgb(34 197 94 / 16%)";
        context.fillRect(cup.x - cup.width / 2, cup.y - cup.height, cup.width, cup.height);
        context.lineCap = "round";
        context.lineJoin = "round";
        context.strokeStyle = "#374151";
        context.lineWidth = WALL_HALF * 2;

        for (const [a, b] of level.walls ?? []) {
            context.beginPath();
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
            context.stroke();
        }

        context.strokeStyle = "#16a34a";
        context.beginPath();
        cupWalls(cup).forEach(([a, b], index) => {
            if (index === 0) {
                context.moveTo(a.x, a.y);
            }

            context.lineTo(b.x, b.y);
        });
        context.stroke();

        // Yıldızlar (toplananlar soluk).
        level.stars.forEach((star, index) => {
            const taken = world?.collected[index] === true;
            drawStar(context, star, STAR_RADIUS, taken ? "rgb(250 204 21 / 25%)" : "#facc15");
        });

        // Oyuncunun çizgileri.
        context.strokeStyle = "#2563eb";
        context.lineWidth = LINE_HALF * 2;

        for (const line of [...lines, ...(drawing !== null ? [drawing.line] : [])]) {
            if (line.length === 0) {
                continue;
            }

            context.beginPath();
            context.moveTo(line[0].x, line[0].y);

            for (const point of line.slice(1)) {
                context.lineTo(point.x, point.y);
            }

            if (line.length === 1) {
                context.lineTo(line[0].x + 0.01, line[0].y);
            }

            context.stroke();
        }

        // Top (alanın dışına düşünce çerçevenin dışına çizilmez).
        const ball = world?.position ?? level.ball;
        context.save();
        context.beginPath();
        context.rect(0, 0, AREA, AREA);
        context.clip();
        context.beginPath();
        context.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
        context.fillStyle = "#ef4444";
        context.fill();
        context.beginPath();
        context.arc(ball.x - BALL_RADIUS * 0.35, ball.y - BALL_RADIUS * 0.35, BALL_RADIUS * 0.3, 0, Math.PI * 2);
        context.fillStyle = "rgb(255 255 255 / 70%)";
        context.fill();
        context.restore();

        // Çerçeve.
        context.strokeStyle = "#94a3b8";
        context.lineWidth = 2 * unit;
        context.strokeRect(0, 0, AREA, AREA);
    }

    const toBoard = (event: PointerEvent): Vec => {
        const rect = canvas.getBoundingClientRect();
        const scale = AREA / board.size;

        return {
            x: (event.clientX - rect.left - board.left) * scale,
            y: (event.clientY - rect.top - board.top) * scale
        };
    };

    const canDraw = (): boolean => world === null && message.hidden === true && levelsPanel.hidden === true;

    canvas.addEventListener("pointerdown", (event) => {
        if (drawing !== null || !canDraw() || event.button > 0) {
            return;
        }

        const point = toBoard(event);

        if (point.x < 0 || point.y < 0 || point.x > AREA || point.y > AREA) {
            return;
        }

        const line: Vec[] = [];
        const result = extendLine(line, point, level.ink - inkUsed(), level.zones ?? []);

        if (line.length === 0 || result.done) {
            return;
        }

        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        drawing = { pointerId: event.pointerId, line, done: false };
        render();
    });

    canvas.addEventListener("pointermove", (event) => {
        if (drawing === null || event.pointerId !== drawing.pointerId || drawing.done) {
            return;
        }

        const events = typeof event.getCoalescedEvents === "function" ? event.getCoalescedEvents() : [];

        for (const sample of events.length > 0 ? events : [event]) {
            const point = toBoard(sample);
            point.x = Math.max(0, Math.min(AREA, point.x));
            point.y = Math.max(0, Math.min(AREA, point.y));
            const result = extendLine(drawing.line, point, level.ink - inkUsed() - lineLength(drawing.line), level.zones ?? []);

            if (result.done) {
                drawing.done = true;
                break;
            }
        }

        updateInkPreview();
        render();
    });

    const endDrawing = (event: PointerEvent): void => {
        if (drawing === null || event.pointerId !== drawing.pointerId) {
            return;
        }

        // Tek noktalı dokunuş çizgi sayılmaz.
        if (drawing.line.length >= 2) {
            lines.push(drawing.line);
        }

        drawing = null;
        updateBar();
        render();
    };

    canvas.addEventListener("pointerup", endDrawing);
    canvas.addEventListener("pointercancel", endDrawing);

    // Çizerken mürekkep çubuğu da azalır.
    function updateInkPreview(): void {
        const used = inkUsed() + (drawing !== null ? lineLength(drawing.line) : 0);
        const left = Math.max(0, 1 - used / level.ink);
        inkFill.style.width = `${left * 100}%`;
        ink.classList.toggle("ballgame__ink--low", left < 0.15);
    }

    // --- Düğmeler ve klavye ---

    levelsButton.addEventListener("click", () => {
        if (levelsPanel.hidden) {
            showLevels();
        } else {
            hideLevels();
            render();
        }
    });
    // Biten denemenin kartı açıkken çizgiler değişirse önce kart kapanır, top başa döner.
    const changeLines = (change: () => void): void => {
        if (world !== null) {
            stopRun();
        }

        change();
        updateBar();
        render();
    };

    undoButton.addEventListener("click", () => changeLines(() => lines.pop()));
    clearButton.addEventListener("click", () => changeLines(() => {
        lines = [];
    }));
    playButton.addEventListener("click", play);
    stage.addEventListener("pointerdown", (event) => {
        if (!levelsPanel.hidden && !levelsPanel.contains(event.target as Node)) {
            event.preventDefault();
            hideLevels();
            render();
        }
    });

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const observer = new ResizeObserver(resize);

    const onKeyDown = (event: KeyboardEvent): void => {
        // Oyun açıkken kısayollar çizime gitmesin (Ctrl+Z çizimi geri almasın, Delete seçimi silmesin).
        event.stopPropagation();

        if (event.key === "Escape") {
            event.preventDefault();

            if (!levelsPanel.hidden) {
                hideLevels();
                render();
            } else {
                close();
            }
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
            event.preventDefault();

            if (world === null || world.state !== "running") {
                changeLines(() => lines.pop());
            }
        } else if (event.key === " " && !(event.target instanceof HTMLButtonElement)) {
            event.preventDefault();

            if (levelsPanel.hidden && message.hidden) {
                play();
            }
        }
    };

    // Uygulama arka plana geçince top durur; dönünce kaldığı yerden sürer.
    const onVisibility = (): void => {
        if (document.hidden) {
            cancelAnimationFrame(frame);
            frame = 0;
        } else if (world !== null && world.state === "running" && frame === 0) {
            lastTime = performance.now();
            frame = requestAnimationFrame(tick);
        }
    };

    function close(): void {
        if (openRoot !== root) {
            return;
        }

        openRoot = null;
        cancelAnimationFrame(frame);
        observer.disconnect();
        document.removeEventListener("keydown", onKeyDown, true);
        document.removeEventListener("visibilitychange", onVisibility);
        root.remove();
        previousFocus?.focus();
    }

    closeButton.addEventListener("click", close);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("visibilitychange", onVisibility);

    openRoot = root;
    document.body.append(root);
    observer.observe(stage);
    resize();
    updateBar();
    playButton.focus();

}

function drawStar(context: CanvasRenderingContext2D, center: Vec, radius: number, color: string): void {

    context.beginPath();

    for (let index = 0; index < 10; index++) {
        const angle = -Math.PI / 2 + index * Math.PI / 5;
        const distance = index % 2 === 0 ? radius : radius * 0.45;
        const x = center.x + Math.cos(angle) * distance;
        const y = center.y + Math.sin(angle) * distance;

        if (index === 0) {
            context.moveTo(x, y);
        } else {
            context.lineTo(x, y);
        }
    }

    context.closePath();
    context.fillStyle = color;
    context.fill();

}
