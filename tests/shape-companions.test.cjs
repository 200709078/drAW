// Çemberin merkezi ve dik üçgenin diklik sembolü şekille birlikte seçilir, taşınır, silinir (kullanıcı kararı 2026-12-26).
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

const { shapeGroup } = require("../src/shapes/ShapeCompanions.ts");
const { Document } = require("../src/document/Document.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { DocumentRenderer } = require("../src/renderers/DocumentRenderer.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { PointerManager } = require("../src/core/PointerManager.ts");
const { ToolManager } = require("../src/core/ToolManager.ts");
const { SelectionTool } = require("../src/tools/SelectionTool.ts");
const { MagicPenTool } = require("../src/tools/MagicPenTool.ts");
const { EraserTool } = require("../src/tools/EraserTool.ts");
const { PartialEraserTool } = require("../src/tools/PartialEraserTool.ts");
const { Point } = require("../src/document/Point.ts");
const { Stroke } = require("../src/document/Stroke.ts");

if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

class ElementStub extends EventTarget {
    style = {};
    setAttribute() {}
    remove() {}
}

class CanvasStub extends ElementStub {
    captures = new Set();
    setPointerCapture(id) { this.captures.add(id); }
    hasPointerCapture(id) { return this.captures.has(id); }
    releasePointerCapture(id) { this.captures.delete(id); }
}

function random(seed) {
    let state = seed;
    return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

function circle(cx, cy, radius, rnd = random(9)) {
    return Array.from({ length: 81 }, (_, index) => {
        const angle = index / 80 * Math.PI * 2 * 1.04;
        return { x: cx + radius * Math.cos(angle) + (rnd() - 0.5) * 4, y: cy + radius * Math.sin(angle) + (rnd() - 0.5) * 4 };
    });
}

function polygon(corners, rnd = random(11)) {
    const points = [];
    for (let index = 0; index < corners.length; index++) {
        const a = corners[index];
        const b = corners[(index + 1) % corners.length];
        for (let step = 0; step < 30; step++) {
            const t = step / 30;
            points.push({ x: a.x + (b.x - a.x) * t + (rnd() - 0.5) * 6, y: a.y + (b.y - a.y) * t + (rnd() - 0.5) * 6 });
        }
    }
    points.push({ x: corners[0].x + 4, y: corners[0].y });
    return points;
}

function fixture(t) {
    const previous = {
        window: Object.getOwnPropertyDescriptor(global, "window"),
        document: Object.getOwnPropertyDescriptor(global, "document")
    };
    global.window = new EventTarget();
    global.document = { createElement: () => new ElementStub(), body: { appendChild() {} } };
    const canvas = new CanvasStub();
    const context = new DrawingContext(canvas, {});
    const document = new Document();
    const renderer = new DocumentRenderer(context, document);
    t.mock.method(renderer, "render", () => {});
    const history = new HistoryManager(document);
    const selection = new SelectionTool(context, document, renderer, history);
    const magic = new MagicPenTool(context, document, renderer, history, "standard");
    magic.setLineWidth(6);
    const tools = new ToolManager();
    new PointerManager(canvas, tools, context.getViewport());
    t.after(() => {
        tools.getActiveTool()?.deactivate();
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(global, key, descriptor);
            else delete global[key];
        }
    });
    let id = 1;
    const send = (type, pointerId, x, y) => canvas.dispatchEvent(Object.assign(new Event(type), {
        pointerId, pointerType: "mouse", button: 0, buttons: type === "pointerup" ? 0 : 1, pressure: 0.5,
        offsetX: x, offsetY: y, clientX: x, clientY: y, shiftKey: false, ctrlKey: false, metaKey: false
    }));
    return {
        document, renderer, history, selection, tools,
        strokes: () => document.getCurrentPage().getStrokes(),
        selected: () => renderer.getSelectionBounds(),
        draw(points) {
            tools.setTool(magic);
            const pointerId = ++id;
            send("pointerdown", pointerId, points[0].x, points[0].y);
            for (const point of points.slice(1, -1)) send("pointermove", pointerId, point.x, point.y);
            send("pointerup", pointerId, points.at(-1).x, points.at(-1).y);
        },
        tap(x, y) {
            const pointerId = ++id;
            send("pointerdown", pointerId, x, y);
            send("pointerup", pointerId, x, y);
        },
        /** Seçim kutusunun üst kenarından (tutamaçlardan uzakta) sürükler. */
        moveSelection(dx, dy) {
            const bounds = renderer.getSelectionBounds();
            const x = bounds.minX + (bounds.maxX - bounds.minX) * 0.3;
            this.drag({ x, y: bounds.minY }, { x: x + dx, y: bounds.minY + dy });
        },
        drag(from, to) {
            const pointerId = ++id;
            send("pointerdown", pointerId, from.x, from.y);
            send("pointermove", pointerId, (from.x + to.x) / 2, (from.y + to.y) / 2);
            send("pointermove", pointerId, to.x, to.y);
            send("pointerup", pointerId, to.x, to.y);
        },
        use(tool) {
            tools.setTool(tool === "selection" ? selection
                : tool === "line" ? new EraserTool(context, document, renderer, history)
                    : new PartialEraserTool(context, document, renderer, history));
        }
    };
}

const at = (stroke) => [stroke.getPoints()[0].getX(), stroke.getPoints()[0].getY()];

test("a circle and its centre, a right triangle and its mark and dot form groups; plain shapes and tap dots do not", (t) => {
    const f = fixture(t);
    f.draw(circle(200, 200, 80));
    f.draw(polygon([{ x: 400, y: 100 }, { x: 405, y: 300 }, { x: 600, y: 296 }]));
    f.draw(polygon([{ x: 150, y: 400 }, { x: 260, y: 560 }, { x: 40, y: 565 }]));
    const [ring, centre, triangle, mark, markDot, plain] = f.strokes();
    assert.equal(f.strokes().length, 6);
    assert.deepEqual(shapeGroup(f.strokes(), ring), [ring, centre]);
    assert.deepEqual(shapeGroup(f.strokes(), centre), [ring, centre]);
    assert.deepEqual(shapeGroup(f.strokes(), triangle), [triangle, mark, markDot]);
    assert.deepEqual(shapeGroup(f.strokes(), mark), [triangle, mark, markDot]);
    assert.deepEqual(shapeGroup(f.strokes(), markDot), [triangle, mark, markDot]);
    assert.deepEqual(shapeGroup(f.strokes(), plain), [plain], "a triangle without a right angle has no parts");

    // Elle (dokunarak) konan nokta şekil çizgisi değil: çemberin tam merkezinde, hemen arkasında olsa da eşlenmez.
    const handDot = new Stroke("#111827", 6, 1);
    handDot.addPoint(new Point(...at(centre)));
    const page = [ring, handDot];
    assert.deepEqual(shapeGroup(page, ring), [ring]);
    assert.deepEqual(shapeGroup(page, handDot), [handDot]);

    // Esnetme (afin) eşleşmeyi bozmaz.
    for (const stroke of [ring, centre, triangle, mark, markDot]) {
        stroke.setPoints(stroke.getPoints().map((point) => new Point(point.getX() * 1.7 + 13, point.getY() * 0.6 - 7)));
    }
    assert.deepEqual(shapeGroup(f.strokes(), ring), [ring, centre]);
    assert.deepEqual(shapeGroup(f.strokes(), markDot), [triangle, mark, markDot]);
});

test("concentric circles each keep their own centre dot", (t) => {
    const f = fixture(t);
    // Kareli kılavuzla ikisinin merkezi aynı ızgara noktasına oturur.
    f.renderer.setGuideLines("grid");
    f.draw(circle(302, 297, 120));
    f.draw(circle(298, 303, 60, random(4)));
    const [outer, outerDot, inner, innerDot] = f.strokes();
    assert.deepEqual(at(outerDot), at(innerDot), "both centres sit on the same spot");
    assert.deepEqual(shapeGroup(f.strokes(), outer), [outer, outerDot]);
    assert.deepEqual(shapeGroup(f.strokes(), inner), [inner, innerDot]);
    assert.deepEqual(shapeGroup(f.strokes(), innerDot), [inner, innerDot]);
});

test("selecting the circle (or its centre) selects both, and moving it moves the centre too", (t) => {
    const f = fixture(t);
    f.draw(circle(200, 200, 80));
    const [ring, centre] = f.strokes();
    const centreBefore = at(centre);
    f.use("selection");
    const right = ring.getPoints()[0];
    f.tap(right.getX(), right.getY());
    f.moveSelection(50, 30);
    assert.deepEqual(at(centre), [centreBefore[0] + 50, centreBefore[1] + 30], "the centre moved with the circle");
    f.selection.deleteSelection();
    assert.equal(f.strokes().length, 0, "Sil removes the circle and its centre");
    f.history.undo();

    // Merkeze dokununca çember de seçilir.
    f.selection.cancel();
    const [x, y] = at(f.strokes()[1]);
    f.tap(x, y);
    f.selection.deleteSelection();
    assert.equal(f.strokes().length, 0);
});

test("a right triangle moves with its mark and dot; tapping the mark's dot selects the whole triangle", (t) => {
    const f = fixture(t);
    f.draw(polygon([{ x: 400, y: 100 }, { x: 405, y: 300 }, { x: 600, y: 296 }]));
    const [triangle, mark, dot] = f.strokes();
    const before = [mark, dot].map((stroke) => at(stroke));
    f.use("selection");
    const corner = triangle.getPoints()[1];
    f.tap(corner.getX(), corner.getY());
    f.moveSelection(-40, 20);
    const moved = [mark, dot].map((stroke) => at(stroke));
    before.forEach(([x, y], index) => {
        assert.ok(Math.abs(moved[index][0] - (x - 40)) < 1e-9 && Math.abs(moved[index][1] - (y + 20)) < 1e-9);
    });

    f.selection.cancel();
    const [mx, my] = at(dot);
    f.tap(mx, my);
    f.selection.deleteSelection();
    assert.equal(f.strokes().length, 0, "the whole triangle was selected");
});

test("both erasers remove a circle's centre and a right triangle's mark with the shape; undo brings them back", (t) => {
    const f = fixture(t);
    f.draw(circle(200, 200, 80));
    f.draw(polygon([{ x: 400, y: 100 }, { x: 405, y: 300 }, { x: 600, y: 296 }]));
    f.use("line");
    f.tap(f.strokes()[0].getPoints()[0].getX(), f.strokes()[0].getPoints()[0].getY());
    assert.equal(f.strokes().length, 3, "Çizgi Silgi took the circle and its centre");
    f.use("normal");
    const [vertex, far] = f.strokes()[0].getPoints();
    f.tap((vertex.getX() + far.getX()) / 2, (vertex.getY() + far.getY()) / 2);
    assert.equal(f.strokes().length, 0, "Normal Silgi took the triangle, its mark and dot");
    f.history.undo();
    assert.equal(f.strokes().length, 3);
    f.history.undo();
    assert.equal(f.strokes().length, 5);
});
