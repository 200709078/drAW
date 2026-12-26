// Ok uçları ve ızgaraya oturtma (kullanıcı kararları 2026-12-26).
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

const previousTsLoader = require.extensions[".ts"];
require.extensions[".ts"] = (module, filename) => {
    const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    });
    module._compile(outputText, filename);
};

const { recognizeShape, snapToGrid } = require("../src/shapes/ShapeRecognizer.ts");
const { arrowLine, distanceToArrowHeads, arrowHeadPoints } = require("../src/shapes/ArrowHead.ts");
const { Document } = require("../src/document/Document.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { DocumentRenderer } = require("../src/renderers/DocumentRenderer.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { MagicPenTool } = require("../src/tools/MagicPenTool.ts");
const { StrokeRenderer } = require("../src/renderers/StrokeRenderer.ts");
const { DocumentStateSerializer } = require("../src/autosave/DocumentStateSerializer.ts");
const { CoordinateAxes } = require("../src/document/CoordinateAxes.ts");
const { Stroke } = require("../src/document/Stroke.ts");
const { Point } = require("../src/document/Point.ts");

if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

function shapeLine(x1, y1, x2, y2, width = 4) {
    const stroke = new Stroke("#111827", width, 1, true);
    stroke.addPoint(new Point(x1, y1));
    stroke.addPoint(new Point(x2, y2));
    return stroke;
}

function random(seed) {
    let state = seed;
    return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Elle çizilmiş gibi düz çizgi. */
function handLine(a, b, rnd = random(5), noise = 2) {
    return Array.from({ length: 40 }, (_, index) => ({
        x: a.x + (b.x - a.x) * index / 39 + (rnd() - 0.5) * 2 * noise,
        y: a.y + (b.y - a.y) * index / 39 + (rnd() - 0.5) * 2 * noise
    }));
}

function polygon(corners, rnd, noise = 3, perEdge = 30) {
    const points = [];
    for (let index = 0; index < corners.length; index++) {
        const a = corners[index];
        const b = corners[(index + 1) % corners.length];
        for (let step = 0; step < perEdge; step++) {
            const t = step / perEdge;
            points.push({ x: a.x + (b.x - a.x) * t + (rnd() - 0.5) * 2 * noise, y: a.y + (b.y - a.y) * t + (rnd() - 0.5) * 2 * noise });
        }
    }
    points.push({ x: corners[0].x + 3, y: corners[0].y });
    return points;
}

function circle(cx, cy, radius, rnd = random(9)) {
    return Array.from({ length: 81 }, (_, index) => {
        const angle = index / 80 * Math.PI * 2 * 1.04;
        return { x: cx + radius * Math.cos(angle) + (rnd() - 0.5) * 6, y: cy + radius * Math.sin(angle) + (rnd() - 0.5) * 6 };
    });
}

const onLattice = (point, grid) => {
    const kx = (point.x - grid.originX) / grid.step;
    const ky = (point.y - grid.originY) / grid.step;
    return Math.abs(kx - Math.round(kx)) < 1e-9 && Math.abs(ky - Math.round(ky)) < 1e-9;
};

// --- Ok ucu geometrisi ---

test("an arrowhead is 12 + 3 × width long (at most a third of the line), 0.4 × as wide, and the line ends inside it", () => {
    const line = arrowLine({ x: 0, y: 0 }, { x: 300, y: 0 }, 4, false, true);
    const [head] = line.heads;
    assert.equal(line.heads.length, 1);
    assert.deepEqual(head.tip, { x: 300, y: 0 });
    assert.deepEqual(head.left, { x: 276, y: 9.600000000000001 });
    assert.deepEqual(head.right, { x: 276, y: -9.600000000000001 });
    assert.deepEqual(line.start, { x: 0, y: 0 });
    assert.deepEqual(line.end, { x: 288, y: 0 }, "the line stops halfway into the head so the tip stays sharp");

    const short = arrowLine({ x: 0, y: 0 }, { x: 0, y: 30 }, 10, true, true);
    assert.equal(short.heads.length, 2);
    assert.equal(Math.hypot(short.heads[0].tip.x - short.heads[0].left.x, 0) > 0, true);
    // 12 + 30 = 42 > 30 / 3: boy 10'a iner.
    assert.deepEqual(short.heads[0].tip, { x: 0, y: 0 });
    assert.equal(short.heads[1].left.y, 20);
    assert.equal(short.start.y, 5);
    assert.equal(short.end.y, 25);

    assert.deepEqual(arrowLine({ x: 0, y: 0 }, { x: 10, y: 0 }, 4, false, false).heads, []);
});

test("arrowheads count for hits and selection bounds; plain lines and freehand strokes have none", () => {
    const line = shapeLine(0, 100, 300, 100);
    assert.equal(distanceToArrowHeads(line, 290, 105), Infinity);
    line.setArrows(false, true);
    // x = 285'te ok ucunun yarı genişliği 9,6 × 15 / 24 = 6.
    assert.equal(distanceToArrowHeads(line, 285, 105), 0, "inside the head");
    assert.ok(Math.abs(distanceToArrowHeads(line, 276, 120) - (120 - 109.6)) < 1e-9, "distance to the head's base corner");
    assert.equal(arrowHeadPoints(line).length, 3);

    const freehand = new Stroke("#111827", 4, 1, false);
    freehand.addPoint(new Point(0, 0));
    freehand.addPoint(new Point(100, 0));
    freehand.setArrows(true, true);
    assert.equal(freehand.isArrowLine(), false);
    assert.deepEqual(arrowHeadPoints(freehand), []);

    const canvas = Object.assign(new EventTarget(), { style: {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
    const renderer = new DocumentRenderer(new DrawingContext(canvas, {}), new Document());
    renderer.setSelectedStrokes([line]);
    const bounds = renderer.getSelectionBounds();
    assert.equal(bounds.minY, 100 - 9.600000000000001);
    assert.equal(bounds.maxY, 100 + 9.600000000000001);
});

test("the renderer draws a shortened line and a filled triangle at each arrow end", () => {
    const calls = [];
    const context = new Proxy({}, {
        get: (target, name) => name in target ? target[name] : (...args) => calls.push([name, ...args]),
        set: (target, name, value) => { target[name] = value; calls.push(["set " + String(name), value]); return true; }
    });
    const renderer = new StrokeRenderer({ getContext: () => context });
    const line = shapeLine(0, 0, 300, 0);
    line.setArrows(true, true);
    renderer.render(line);
    const moves = calls.filter(([name]) => name === "moveTo");
    assert.deepEqual(moves[0], ["moveTo", 12, 0], "the line starts inside the start head");
    assert.deepEqual(calls.find(([name]) => name === "lineTo"), ["lineTo", 288, 0]);
    assert.deepEqual(moves.slice(1), [["moveTo", 0, 0], ["moveTo", 300, 0]], "one triangle per end, tip first");
    assert.equal(calls.filter(([name]) => name === "fill").length, 2);
    assert.ok(calls.some(([name, value]) => name === "set fillStyle" && value === "#111827"));
});

// --- Kayıt, geri alma ---

test("arrow flags are saved only when on, old records open without arrows, and undo snapshots keep them", () => {
    const serializer = new DocumentStateSerializer();
    const line = shapeLine(0, 0, 100, 0);
    const plain = shapeLine(0, 50, 100, 50);
    line.setArrows(false, true);
    const saved = serializer.serialize({ strokes: [line, plain], images: [], texts: [], axes: [] });
    assert.equal(saved.strokes[0].arrowEnd, true);
    assert.equal("arrowStart" in saved.strokes[0], false);
    assert.equal("arrowEnd" in saved.strokes[1], false, "lines without arrows are written as before");

    const opened = serializer.deserialize(JSON.parse(JSON.stringify(saved)));
    assert.equal(opened.strokes[0].hasArrowStart(), false);
    assert.equal(opened.strokes[0].hasArrowEnd(), true);
    assert.equal(opened.strokes[1].hasArrowEnd(), false);

    const document = new Document();
    const history = new HistoryManager(document);
    history.begin();
    document.getCurrentPage().addStroke(shapeLine(0, 0, 100, 0));
    history.commit();
    const added = document.getCurrentPage().getStrokes()[0];
    history.begin();
    added.setArrows(true, false);
    history.commit();
    assert.equal(history.canUndo(), true);
    history.undo();
    assert.equal(document.getCurrentPage().getStrokes()[0].hasArrowStart(), false);
    history.redo();
    assert.equal(document.getCurrentPage().getStrokes()[0].hasArrowStart(), true, "the snapshot keeps the arrow");
});

// --- Sihirli Kalem: çift dokunuş ---

// Bir testteki bütün düzenekler aynı sahte saati paylaşır.
const clock = { now: 1000 };
const mockedTests = new WeakSet();

function fixture(t, profile = "standard") {
    if (!mockedTests.has(t)) {
        mockedTests.add(t);
        t.mock.method(performance, "now", () => clock.now);
        t.mock.timers.enable({ apis: ["setTimeout"] });
    }
    const canvas = Object.assign(new EventTarget(), { style: {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
    const context = new DrawingContext(canvas, {});
    const document = new Document();
    const renderer = new DocumentRenderer(context, document);
    t.mock.method(renderer, "render", () => {});
    const history = new HistoryManager(document);
    const tool = new MagicPenTool(context, document, renderer, history, profile);
    tool.setColor("#0000ff");
    tool.setLineWidth(8);
    const event = (x, y) => ({ pointerId: 1, pointerType: "mouse", pressure: 0.5, offsetX: x, offsetY: y, clientX: x, clientY: y });
    const wait = (ms) => {
        clock.now += ms;
        t.mock.timers.tick(ms);
    };
    return {
        document, history, renderer, tool, wait,
        strokes: () => document.getCurrentPage().getStrokes(),
        draw(points) {
            tool.onPointerDown(event(points[0].x, points[0].y));
            for (const point of points.slice(1, -1)) tool.onPointerMove(event(point.x, point.y));
            tool.onPointerUp(event(points.at(-1).x, points.at(-1).y));
        },
        tap(x, y, hold = 30) {
            tool.onPointerDown(event(x, y));
            wait(hold);
            tool.onPointerUp(event(x, y));
        }
    };
}

test("a double tap near a line end toggles its arrowhead in one undo step, without dots", (t) => {
    const f = fixture(t);
    f.draw(handLine({ x: 100, y: 200 }, { x: 400, y: 203 }));
    const [line] = f.strokes();
    assert.equal(f.strokes().length, 1);
    assert.equal(line.isArrowLine(), true);

    f.tap(398, 206);
    assert.equal(f.strokes().length, 1, "the first tap near an end waits");
    f.wait(100);
    f.tap(400, 205);
    assert.equal(f.strokes().length, 1, "no dot");
    assert.equal(line.hasArrowEnd(), true);
    assert.equal(line.hasArrowStart(), false);
    f.wait(1000);
    assert.equal(f.strokes().length, 1, "nothing arrives later either");

    // Öbür uç: çift ok.
    f.tap(103, 200);
    f.wait(120);
    f.tap(101, 199);
    assert.equal(f.strokes()[0].hasArrowStart(), true);
    assert.equal(f.strokes()[0].hasArrowEnd(), true);

    // Her değişiklik bir geri alma adımı.
    f.history.undo();
    assert.equal(f.strokes()[0].hasArrowStart(), false);
    assert.equal(f.strokes()[0].hasArrowEnd(), true);
    f.history.undo();
    assert.equal(f.strokes()[0].hasArrowEnd(), false);

    // Tekrar çift dokunuş oku kaldırır.
    f.history.redo();
    f.tap(400, 203);
    f.wait(100);
    f.tap(400, 203);
    assert.equal(f.strokes()[0].hasArrowEnd(), false);
});

test("a single tap near a line end still places its dot after the wait; slow, jittery or far second taps are plain taps", (t) => {
    const f = fixture(t);
    f.draw(handLine({ x: 100, y: 200 }, { x: 400, y: 200 }));
    const line = f.strokes()[0];

    f.tap(398, 202);
    assert.equal(f.strokes().length, 1);
    f.wait(349);
    assert.equal(f.strokes().length, 1);
    f.wait(2);
    assert.equal(f.strokes().length, 2, "no second tap: the dot is placed");
    assert.equal(f.strokes()[1].isShape(), false);
    f.history.undo();
    assert.equal(f.strokes().length, 1, "the dot is one undo step");

    // Çok yavaş ikinci dokunuş: iki nokta, ok yok.
    f.tap(398, 202);
    f.wait(400);
    f.tap(398, 202);
    f.wait(400);
    assert.equal(f.strokes().length, 3);
    assert.equal(line.hasArrowEnd(), false);
    f.history.undo();
    f.history.undo();

    // Çok hızlı ikinci temas (titreme, 60 ms'den kısa): çift dokunuş sayılmaz.
    f.tap(398, 202, 10);
    f.wait(20);
    f.tap(398, 202, 10);
    f.wait(400);
    assert.equal(line.hasArrowEnd(), false);
    assert.equal(f.strokes().length, 3);
    f.history.undo();
    f.history.undo();

    // Uzak ikinci dokunuş: iki nokta.
    f.tap(398, 202);
    f.wait(80);
    f.tap(380, 202);
    f.wait(400);
    assert.equal(line.hasArrowEnd(), false);
    assert.equal(f.strokes().length, 3);
    f.history.undo();
    f.history.undo();

    // Çizginin ortasına çift dokunuş: ok yok, noktalar hemen konur.
    f.tap(250, 200);
    assert.equal(f.strokes().length, 2);
    f.wait(80);
    f.tap(250, 200);
    assert.equal(f.strokes().length, 3);
    assert.equal(line.hasArrowStart() || line.hasArrowEnd(), false);
});

test("drawing right after a tap near an end places the waiting dot first, as its own step; undo drops a waiting tap", (t) => {
    const f = fixture(t);
    f.draw(handLine({ x: 100, y: 200 }, { x: 400, y: 200 }));
    f.tap(400, 200);
    f.wait(80);
    f.draw(handLine({ x: 400, y: 200 }, { x: 400, y: 500 }));
    assert.equal(f.strokes().length, 3, "line, dot, new line");
    assert.equal(f.strokes()[1].getPoints().length <= 2 && !f.strokes()[1].isShape(), true);
    f.history.undo();
    f.history.undo();
    assert.equal(f.strokes().length, 2, "the new line was its own steps");

    f.tap(400, 200);
    f.history.undo();
    f.wait(400);
    assert.equal(f.strokes().length, 1, "an undo while a tap waits drops it");
});

test("double taps work on old Çizgi tool lines and on the board with a wider end radius", (t) => {
    const f = fixture(t, "smartboard");
    const line = shapeLine(100, 100, 500, 100, 6);
    f.document.getCurrentPage().addStroke(line);
    f.tap(530, 100);
    f.wait(100);
    f.tap(530, 100);
    assert.equal(line.hasArrowEnd(), true, "30 px away still counts on the board");

    const pc = fixture(t);
    const other = shapeLine(100, 100, 500, 100, 6);
    pc.document.getCurrentPage().addStroke(other);
    pc.tap(530, 100);
    pc.wait(100);
    pc.tap(530, 100);
    assert.equal(other.hasArrowEnd(), false, "30 px is too far on a PC");
});

// --- Izgaraya oturtma ---

test("with a grid, line ends, triangle and rectangle corners and circle centres sit on grid points", () => {
    const grid = { originX: 25, originY: 10, step: 40 };
    const line = recognizeShape(handLine({ x: 30, y: 15 }, { x: 190, y: 92 }), { minSize: 24, grid });
    assert.equal(line.kind, "line");
    assert.deepEqual(line.points, [{ x: 25, y: 10 }, { x: 185, y: 90 }], "no 45° snap, ends on grid points");

    // Dik açı yalnız oturtunca tam 90° ise.
    const right = recognizeShape(polygon([{ x: 30, y: 10 }, { x: 30, y: 168 }, { x: 186, y: 172 }], random(3)), { minSize: 24, grid });
    assert.equal(right.kind, "triangle");
    assert.ok(right.points.every((point) => onLattice(point, grid)));
    assert.ok(right.mark !== undefined, "exactly 90° after snapping: right-angle mark");
    const oblique = recognizeShape(polygon([{ x: 100, y: 10 }, { x: 180, y: 170 }, { x: 20, y: 160 }], random(4)), { minSize: 24, grid });
    assert.equal(oblique.kind, "triangle");
    assert.ok(oblique.points.every((point) => onLattice(point, grid)));
    assert.equal(oblique.mark, undefined);

    const rectangle = recognizeShape(polygon([{ x: 30, y: 12 }, { x: 260, y: 8 }, { x: 262, y: 130 }, { x: 28, y: 134 }], random(5)), { minSize: 24, grid });
    assert.equal(rectangle.kind, "rectangle");
    assert.deepEqual(rectangle.points.slice(0, 4), [{ x: 25, y: 10 }, { x: 265, y: 10 }, { x: 265, y: 130 }, { x: 25, y: 130 }]);

    const round = recognizeShape(circle(108, 92, 78), { minSize: 24, grid });
    assert.equal(round.kind, "ellipse");
    assert.deepEqual(round.center, { x: 105, y: 90 });
    const radius = Math.hypot(round.points[0].x - 105, round.points[0].y - 90);
    assert.ok(Math.abs(radius - 80) < 1e-9, "the radius snaps to a whole unit when close");

    assert.deepEqual(snapToGrid({ x: 44, y: -12 }, grid), { x: 25, y: -30 });
});

test("Sihirli Kalem snaps to the page grid only with the Kareli guide, and to a plane's own grid inside it", (t) => {
    const f = fixture(t);
    f.draw(handLine({ x: 103, y: 98 }, { x: 288, y: 210 }));
    assert.notEqual(f.strokes()[0].getPoints()[0].getX(), 100, "no guide, no plane: drawn as before");
    assert.equal(f.strokes()[0].hasArrowEnd(), false, "no grid: no arrow");

    const g = fixture(t);
    g.renderer.setGuideLines("grid");
    g.draw(handLine({ x: 103, y: 98 }, { x: 288, y: 210 }));
    const ends = g.strokes()[0].getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));
    assert.deepEqual(ends, [{ x: 100, y: 100 }, { x: 300, y: 200 }]);
    // Kareli zeminde çizgi, bittiği uçta oklu gelir; ok ayrı geri alma adımı.
    assert.equal(g.strokes()[0].hasArrowEnd(), true);
    assert.equal(g.strokes()[0].hasArrowStart(), false);
    g.history.undo();
    assert.equal(g.strokes()[0].hasArrowEnd(), false, "the first undo removes only the arrow");
    assert.equal(g.strokes()[0].isShape(), true);
    g.history.undo();
    assert.equal(g.strokes()[0].isShape(), false, "the second undo brings back the hand drawing");
    g.history.redo();
    g.history.redo();
    assert.equal(g.strokes()[0].hasArrowEnd(), true);
    g.draw(handLine({ x: 448, y: 302 }, { x: 252, y: 398 }));
    const back = g.strokes().at(-1);
    assert.deepEqual([back.getPoints()[1].getX(), back.getPoints()[1].getY()], [250, 400], "the arrow sits where the stroke ended");
    assert.equal(back.hasArrowEnd(), true);
    // Üç adım: ok, şekil, elle çizilen.
    g.history.undo();
    g.history.undo();
    g.history.undo();
    assert.equal(g.strokes().length, 1);
    // Tek dokunuşla konan nokta da oturur, tek adımda.
    g.tap(462, 437);
    const dot = g.strokes().at(-1);
    assert.deepEqual([dot.getPoints()[0].getX(), dot.getPoints()[0].getY()], [450, 450]);
    assert.equal(dot.getPoints().length, 1);
    assert.equal(dot.isShape(), false);
    g.history.undo();
    assert.equal(g.strokes().length, 1, "the snapped dot is one undo step");

    // Izgarası açık düzlem (birim 40): düzlemin noktaları. Izgarası kapalı düzlem: Kareli kılavuz.
    const p = fixture(t);
    p.document.getCurrentPage().addAxes(new CoordinateAxes(500, 500, 40, { left: 5, right: 5, up: 5, down: 5 }, false, true));
    p.draw(handLine({ x: 505, y: 497 }, { x: 696, y: 383 }));
    const planeEnds = p.strokes()[0].getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));
    assert.deepEqual(planeEnds, [{ x: 500, y: 500 }, { x: 700, y: 380 }]);
    assert.equal(p.strokes()[0].hasArrowEnd(), true, "a plane's grid also gives an arrow at the end");
    p.tap(538, 463);
    assert.deepEqual([p.strokes().at(-1).getPoints()[0].getX(), p.strokes().at(-1).getPoints()[0].getY()], [540, 460]);

    const q = fixture(t);
    q.document.getCurrentPage().addAxes(new CoordinateAxes(500, 500, 40, { left: 5, right: 5, up: 5, down: 5 }, false, false));
    q.draw(handLine({ x: 505, y: 497 }, { x: 696, y: 383 }));
    assert.notEqual(q.strokes()[0].getPoints()[0].getX(), 500, "plane grid off, no Kareli guide: no snapping");
    assert.equal(q.strokes()[0].hasArrowEnd(), false);
    q.renderer.setGuideLines("grid");
    q.draw(handLine({ x: 505, y: 497 }, { x: 696, y: 383 }));
    const pageEnds = q.strokes().at(-1).getPoints().map((point) => ({ x: point.getX(), y: point.getY() }));
    assert.deepEqual(pageEnds, [{ x: 500, y: 500 }, { x: 700, y: 400 }], "plane grid off: the 50 px page grid");
});

test("a tap (down and up at the same spot) is painted as a filled dot, also with the highlighter", () => {
    for (const opacity of [1, 0.4]) {
        const calls = [];
        const context = new Proxy({}, {
            get: (target, name) => name in target ? target[name] : (...args) => calls.push([name, ...args]),
            set: (target, name, value) => { target[name] = value; return true; }
        });
        const renderer = new StrokeRenderer({ getContext: () => context });
        const tap = new Stroke("#ff0000", 8, opacity);
        tap.addPoint(new Point(40, 50, 1));
        tap.addPoint(new Point(40, 50, 0));
        renderer.render(tap);
        assert.deepEqual(calls.find(([name]) => name === "arc"), ["arc", 40, 50, 4, 0, Math.PI * 2]);
        assert.ok(calls.some(([name]) => name === "fill"), "Chrome draws nothing for a zero-length line, so the dot is filled");
    }
});
