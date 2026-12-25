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

const { recognizeShape } = require("../src/shapes/ShapeRecognizer.ts");
const { Document } = require("../src/document/Document.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { DocumentRenderer } = require("../src/renderers/DocumentRenderer.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { MagicPenTool } = require("../src/tools/MagicPenTool.ts");
const { PenTool } = require("../src/tools/PenTool.ts");
const { StrokeRenderer } = require("../src/renderers/StrokeRenderer.ts");
const { Stroke } = require("../src/document/Stroke.ts");
const { Point } = require("../src/document/Point.ts");

if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

// --- Elle çizim benzetimi: sabit tohumlu gürültü, köşelerde biraz taşma ---

function random(seed) {
    let state = seed;
    return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function polygon(corners, rnd, noise = 4, perEdge = 30) {
    const jitter = () => (rnd() - 0.5) * 2 * noise;
    const points = [];
    for (let index = 0; index < corners.length; index++) {
        const a = corners[index];
        const b = corners[(index + 1) % corners.length];
        for (let step = 0; step < perEdge; step++) {
            const t = step / perEdge;
            points.push({ x: a.x + (b.x - a.x) * t + jitter(), y: a.y + (b.y - a.y) * t + jitter() });
        }
    }
    points.push({ x: corners[0].x + 4 + jitter(), y: corners[0].y + jitter() });
    return points;
}

function ellipse(radiusX, radiusY, rnd, sweep = 1.05, noise = 4) {
    const points = [];
    for (let index = 0; index <= 80; index++) {
        const angle = index / 80 * Math.PI * 2 * sweep;
        points.push({
            x: 300 + radiusX * Math.cos(angle) + (rnd() - 0.5) * 2 * noise,
            y: 300 + radiusY * Math.sin(angle) + (rnd() - 0.5) * 2 * noise
        });
    }
    return points;
}

function rotate(points, degrees) {
    const angle = degrees * Math.PI / 180;
    return points.map(({ x, y }) => ({ x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) }));
}

function angles(points) {
    const corners = points.slice(0, 3);
    return corners.map((vertex, index) => {
        const a = corners[(index + 2) % 3];
        const b = corners[(index + 1) % 3];
        const u = { x: a.x - vertex.x, y: a.y - vertex.y };
        const v = { x: b.x - vertex.x, y: b.y - vertex.y };
        return Math.acos((u.x * v.x + u.y * v.y) / Math.hypot(u.x, u.y) / Math.hypot(v.x, v.y)) * 180 / Math.PI;
    });
}

const recognize = (points) => recognizeShape(points, { minSize: 20 });

function everySeed(make, check) {
    for (let seed = 1; seed <= 40; seed++) {
        check(recognize(make(random(seed * 7919))), seed);
    }
}

test("circles, also overshooting the start, become a closed circle", () => {
    everySeed((rnd) => ellipse(100, 100, rnd, 1.05 + rnd() * 0.1), (shape, seed) => {
        assert.equal(shape?.kind, "ellipse", `seed ${seed}`);
        const ring = shape.points.slice(0, -1);
        const center = { x: ring.reduce((sum, { x }) => sum + x, 0) / ring.length, y: ring.reduce((sum, { y }) => sum + y, 0) / ring.length };
        const radii = ring.map(({ x, y }) => Math.hypot(x - center.x, y - center.y));
        assert.ok(Math.max(...radii) - Math.min(...radii) < 1e-9, `seed ${seed}: not a circle`);
        assert.deepEqual(shape.points.at(-1), shape.points[0]);
        assert.ok(Math.hypot(shape.center.x - center.x, shape.center.y - center.y) < 1e-9, `seed ${seed}: centre`);
    });
});

test("a clearly flat loop stays an ellipse", () => {
    everySeed((rnd) => ellipse(160, 80, rnd), (shape, seed) => {
        assert.equal(shape?.kind, "ellipse", `seed ${seed}`);
        const xs = shape.points.map(({ x }) => x);
        const ys = shape.points.map(({ y }) => y);
        const ratio = (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys));
        assert.ok(ratio > 1.7 && ratio < 2.3, `seed ${seed}: ratio ${ratio}`);
    });
});

test("rectangles and squares sit on the axes; a nearly square one becomes a square", () => {
    everySeed((rnd) => polygon([{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 150 }, { x: 0, y: 150 }], rnd), (shape, seed) => {
        assert.equal(shape?.kind, "rectangle", `seed ${seed}`);
        const [a, b, c, d] = shape.points;
        assert.ok(a.y === b.y && c.y === d.y && a.x === d.x && b.x === c.x, `seed ${seed}: not axis aligned`);
        assert.ok(Math.abs(b.x - a.x - 300) < 12 && Math.abs(d.y - a.y - 150) < 12, `seed ${seed}: wrong size`);
    });
    everySeed((rnd) => polygon([{ x: 0, y: 0 }, { x: 200, y: 6 }, { x: 196, y: 210 }, { x: -4, y: 198 }], rnd), (shape, seed) => {
        assert.equal(shape?.kind, "rectangle", `seed ${seed}`);
        const [a, b, , d] = shape.points;
        assert.ok(Math.abs((b.x - a.x) - (d.y - a.y)) < 1e-9, `seed ${seed}: not a square`);
    });
});

test("triangles are straightened; a nearly right angle becomes exactly 90°, also when rotated", () => {
    everySeed((rnd) => polygon([{ x: 100, y: 0 }, { x: 200, y: 170 }, { x: 0, y: 172 }], rnd), (shape, seed) => {
        assert.equal(shape?.kind, "triangle", `seed ${seed}`);
        assert.equal(shape.points.length, 4);
        const corners = shape.points.slice(0, 3);
        assert.ok(corners.some((point, index) => point.y === corners[(index + 1) % 3].y),
            `seed ${seed}: the nearly horizontal base is not horizontal`);
    });
    for (const make of [
        (rnd) => polygon([{ x: 0, y: 0 }, { x: 8, y: 200 }, { x: 260, y: 190 }], rnd),
        (rnd) => rotate(polygon([{ x: 0, y: 0 }, { x: 0, y: 200 }, { x: 260, y: 200 }], rnd), 30)
    ]) {
        everySeed(make, (shape, seed) => {
            assert.equal(shape?.kind, "triangle", `seed ${seed}`);
            assert.ok(angles(shape.points).some((angle) => Math.abs(angle - 90) < 1e-6), `seed ${seed}: ${angles(shape.points)}`);
            assertRightAngleMark(shape);
        });
    }
    // Eksenlere yakın dik kenarlar tam yatay ve dikey olur.
    const right = recognize(polygon([{ x: 0, y: 0 }, { x: 8, y: 200 }, { x: 260, y: 190 }], random(11)));
    const vertex = right.points.slice(0, 3).find((point, index, corners) =>
        Math.abs(angles(corners)[index] - 90) < 1e-6);
    const others = right.points.slice(0, 3).filter((point) => point !== vertex);
    assert.ok(others.some((point) => point.x === vertex.x) && others.some((point) => point.y === vertex.y));
});

// Dik üçgen: V, B, C, V; diklik sembolü ayrı: P1, Q, P2 (kare; kenarı kısa dik kenarın %18'i, en çok minSize).
function assertRightAngleMark(shape) {
    assert.equal(shape.points.length, 4);
    assert.equal(shape.mark.length, 3);
    const [vertex, b, c, back] = shape.points;
    const [p1, corner, p2] = shape.mark;
    assert.ok(Math.abs(shape.markCenter.x - (p1.x + p2.x) / 2) < 1e-6 && Math.abs(shape.markCenter.y - (p1.y + p2.y) / 2) < 1e-6,
        "the dot sits in the middle of the mark");
    assert.deepEqual(back, vertex, "the triangle closes at the right angle");
    assert.ok(Math.abs(angles([vertex, b, c])[0] - 90) < 1e-6, "the line starts at the right angle");
    const side = Math.hypot(p1.x - vertex.x, p1.y - vertex.y);
    const shorter = Math.min(Math.hypot(b.x - vertex.x, b.y - vertex.y), Math.hypot(c.x - vertex.x, c.y - vertex.y));
    assert.ok(Math.abs(side - Math.min(0.18 * shorter, 20)) < 1e-6, `mark size ${side}`);
    assert.ok(Math.abs(Math.hypot(p2.x - vertex.x, p2.y - vertex.y) - side) < 1e-6);
    assert.ok(Math.abs((p1.x - vertex.x) * (p2.x - vertex.x) + (p1.y - vertex.y) * (p2.y - vertex.y)) < 1e-6, "square corner");
    assert.ok(Math.abs(corner.x - (p1.x + p2.x - vertex.x)) < 1e-6 && Math.abs(corner.y - (p1.y + p2.y - vertex.y)) < 1e-6);
    // P1 ve P2 dik kenarların üzerinde.
    const cross = (u, v, w) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
    assert.ok(Math.abs(cross(vertex, b, p1)) < 1e-6 && Math.abs(cross(vertex, c, p2)) < 1e-6);
}

test("a right triangle standing on a nearly horizontal hypotenuse gets an exactly horizontal hypotenuse and a 90° apex", () => {
    // Dik açı üstte: tepe Thales çemberinde, taban 3° eğik çizilmiş (kullanıcı isteği, 2026-12-25).
    for (const legAngle of [45, 30, 60]) {
        const radius = 130;
        const apex = { x: 300 - radius * Math.cos(2 * legAngle * Math.PI / 180), y: 300 - radius * Math.sin(2 * legAngle * Math.PI / 180) };
        const corners = rotate([{ x: 170, y: 300 }, apex, { x: 430, y: 300 }], 3);
        everySeed((rnd) => polygon(corners, rnd), (shape, seed) => {
            assert.equal(shape?.kind, "triangle", `${legAngle}° seed ${seed}`);
            const points = shape.points.slice(0, 3);
            const index = angles(points).findIndex((angle) => Math.abs(angle - 90) < 1e-6);
            assert.notEqual(index, -1, `${legAngle}° seed ${seed}: ${angles(points)}`);
            const a = points[(index + 1) % 3];
            const b = points[(index + 2) % 3];
            assert.equal(a.y, b.y, `${legAngle}° seed ${seed}: the hypotenuse is not horizontal`);
            assert.ok(points[index].y < a.y, "the right angle is on top");
            assertRightAngleMark(shape);
        });
    }
});

test("straight strokes become lines; near horizontal, vertical or 45° they snap, otherwise they keep their angle", () => {
    const line = (slope, rnd) => Array.from({ length: 40 }, (_, index) =>
        ({ x: index * 10 + (rnd() - 0.5) * 4, y: index * 10 * slope + (rnd() - 0.5) * 4 }));
    everySeed((rnd) => line(0.05, rnd), (shape, seed) => {
        assert.equal(shape?.kind, "line", `seed ${seed}`);
        assert.ok(Math.abs(shape.points[0].y - shape.points[1].y) < 1e-9, `seed ${seed}: not horizontal`);
    });
    everySeed((rnd) => line(0.95, rnd), (shape, seed) => {
        const [a, b] = shape.points;
        assert.ok(Math.abs((b.y - a.y) - (b.x - a.x)) < 1e-9, `seed ${seed}: not 45°`);
    });
    const slanted = recognize(line(Math.tan(30 * Math.PI / 180), random(5)));
    const angle = Math.atan2(slanted.points[1].y - slanted.points[0].y, slanted.points[1].x - slanted.points[0].x) * 180 / Math.PI;
    assert.ok(Math.abs(angle - 30) < 2, `30° line became ${angle}`);
});

test("handwriting, open arcs, figure eights, scribbles and tiny strokes stay as drawn", () => {
    const rnd = random(3);
    const cases = {
        "S curve": Array.from({ length: 60 }, (_, index) => ({ x: 100 * Math.sin(index / 60 * Math.PI * 2), y: index * 5 })),
        "open arc": ellipse(100, 100, rnd, 0.6, 1),
        "figure eight": Array.from({ length: 81 }, (_, index) => {
            const t = index / 80 * Math.PI * 2;
            return { x: 100 * Math.sin(t), y: 150 * Math.sin(t) * Math.cos(t) };
        }),
        "scribble": (() => {
            let x = 0;
            let y = 0;
            return Array.from({ length: 80 }, () => ({ x: (x += (rnd() - 0.5) * 60), y: (y += (rnd() - 0.5) * 60) }));
        })(),
        "zigzag": Array.from({ length: 12 }, (_, index) => ({ x: index * 30, y: index % 2 === 0 ? 0 : 60 })),
        "tiny circle": ellipse(5, 5, rnd, 1, 0.2),
        "single point": [{ x: 1, y: 1 }, { x: 1, y: 1 }]
    };
    for (const [name, points] of Object.entries(cases)) {
        assert.equal(recognize(points), null, name);
    }
});

// --- Sihirli Kalem aracı: sahte tuval ---

function fixture(t, Tool, ...extra) {
    const canvas = Object.assign(new EventTarget(), { style: {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
    const context = new DrawingContext(canvas, {});
    const document = new Document();
    const renderer = new DocumentRenderer(context, document);
    t.mock.method(renderer, "render", () => {});
    const history = new HistoryManager(document);
    const tool = new Tool(context, document, renderer, history, ...extra);
    tool.setColor("#0000ff");
    tool.setLineWidth(8);
    const event = (x, y) => ({ pointerId: 1, pointerType: "mouse", pressure: 0.5, offsetX: x, offsetY: y, clientX: x, clientY: y });
    return {
        document, history, context,
        strokes: () => document.getCurrentPage().getStrokes(),
        draw(points) {
            tool.onPointerDown(event(points[0].x, points[0].y));
            for (const point of points.slice(1, -1)) tool.onPointerMove(event(point.x, point.y));
            tool.onPointerUp(event(points.at(-1).x, points.at(-1).y));
        }
    };
}

test("Sihirli Kalem turns a drawn circle into a shape stroke and a smaller centre dot; undo brings back the hand drawing, then removes it", (t) => {
    const f = fixture(t, MagicPenTool, "standard");
    f.draw(ellipse(100, 100, random(9)));
    const [shape, dot] = f.strokes();
    assert.equal(f.strokes().length, 2);
    assert.equal(shape.isShape(), true);
    assert.equal(shape.getColor(), "#0000ff");
    assert.equal(shape.getLineWidth(), 8);
    assert.equal(shape.getOpacity(), 1);
    // Merkez noktası: tek nokta, aynı renk, çizgiden küçük (8 × 0,75).
    assert.equal(dot.getPoints().length, 1);
    assert.equal(dot.getColor(), "#0000ff");
    assert.equal(dot.getLineWidth(), 6);
    const ring = shape.getPoints().slice(0, -1);
    const centerX = ring.reduce((sum, point) => sum + point.getX(), 0) / ring.length;
    const centerY = ring.reduce((sum, point) => sum + point.getY(), 0) / ring.length;
    assert.ok(Math.hypot(dot.getPoints()[0].getX() - centerX, dot.getPoints()[0].getY() - centerY) < 1e-9);

    // Elipsin merkez noktası yok.
    const flat = fixture(t, MagicPenTool, "standard");
    flat.draw(ellipse(160, 70, random(9)));
    assert.equal(flat.strokes().length, 1);
    assert.equal(flat.strokes()[0].isShape(), true);

    assert.equal(f.history.undo(), true);
    assert.equal(f.strokes().length, 1);
    assert.equal(f.strokes()[0].isShape(), false, "the first undo should restore the hand drawing");
    assert.equal(f.history.undo(), true);
    assert.equal(f.strokes().length, 0);
    assert.equal(f.history.redo(), true);
    assert.equal(f.history.redo(), true);
    assert.equal(f.strokes()[0].isShape(), true);
});

test("Sihirli Kalem keeps unrecognised strokes and small ones; the board halves the shape width like the Shapes tool", (t) => {
    const f = fixture(t, MagicPenTool, "smartboard");
    f.draw(Array.from({ length: 60 }, (_, index) => ({ x: 100 + 100 * Math.sin(index / 60 * Math.PI * 2), y: 100 + index * 5 })));
    assert.equal(f.strokes()[0].isShape(), false);
    assert.equal(f.history.canUndo(), true);
    f.history.undo();
    assert.equal(f.history.canUndo(), false, "an unrecognised stroke is one history step");

    // Ekranda 24 pikselden küçük: tanınmaz; yakınlaştırınca aynı boy tanınır.
    const small = ellipse(6, 6, random(4), 1, 0.1).map(({ x, y }) => ({ x: x - 280, y: y - 280 }));
    f.draw(small);
    assert.equal(f.strokes().at(-1).isShape(), false);
    f.context.getViewport().zoomAt(0, 0, 4);
    f.draw(small.map(({ x, y }) => ({ x: x * 4, y: y * 4 })));
    const [zoomed, dot] = f.strokes().slice(-2);
    assert.equal(zoomed.isShape(), true);
    assert.equal(zoomed.getLineWidth(), 4, "board shapes use shapeLineWidthForProfile");
    assert.equal(dot.getLineWidth(), 3, "the centre dot is smaller than the circle, at least 3");
});

test("Sihirli Kalem draws a right triangle with a thinner right-angle mark; one undo brings back the hand drawing", (t) => {
    const f = fixture(t, MagicPenTool, "standard");
    f.draw(polygon([{ x: 0, y: 0 }, { x: 8, y: 200 }, { x: 260, y: 190 }], random(11)));
    const [triangle, mark, dot] = f.strokes();
    assert.equal(f.strokes().length, 3);
    assert.equal(triangle.getPoints().length, 4);
    assert.equal(triangle.getLineWidth(), 8);
    assert.equal(mark.isShape(), true);
    assert.equal(mark.getPoints().length, 3);
    assert.equal(mark.getColor(), "#0000ff");
    assert.equal(mark.getLineWidth(), 4, "the mark is half as thick as the triangle");
    assert.equal(dot.getPoints().length, 1);
    assert.equal(dot.getLineWidth(), 6, "a small dot in the mark, like the circle's centre");
    assert.equal(f.history.undo(), true);
    assert.equal(f.strokes().length, 1);
    assert.equal(f.strokes()[0].isShape(), false);

    // Dik olmayan üçgende sembol yok.
    const plain = fixture(t, MagicPenTool, "standard");
    plain.draw(polygon([{ x: 100, y: 0 }, { x: 200, y: 170 }, { x: 0, y: 172 }], random(3)));
    assert.equal(plain.strokes().length, 1);
    assert.equal(plain.strokes()[0].isShape(), true);
});

test("a one-point shape stroke (the circle's centre) is painted as a filled dot", () => {
    const calls = [];
    const context = new Proxy({}, {
        get: (target, name) => name in target ? target[name] : (...args) => calls.push([name, ...args]),
        set: (target, name, value) => { target[name] = value; calls.push(["set " + String(name), value]); return true; }
    });
    const renderer = new StrokeRenderer({ getContext: () => context });
    const dot = new Stroke("#0000ff", 6, 1, true);
    dot.addPoint(new Point(40, 50));
    renderer.render(dot);
    assert.deepEqual(calls.find(([name]) => name === "arc"), ["arc", 40, 50, 3, 0, Math.PI * 2]);
    assert.ok(calls.some(([name]) => name === "fill"), "the dot is filled");
    assert.ok(calls.some(([name, value]) => name === "set fillStyle" && value === "#0000ff"));
});

test("the normal pen never turns a stroke into a shape", (t) => {
    const f = fixture(t, PenTool);
    f.draw(ellipse(100, 100, random(9)));
    assert.equal(f.strokes()[0].isShape(), false);
});
