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

const { CoordinateAxes } = require("../src/document/CoordinateAxes.ts");
const { Document } = require("../src/document/Document.ts");
const { Stroke } = require("../src/document/Stroke.ts");
const { Point } = require("../src/document/Point.ts");
const { DocumentStateSerializer } = require("../src/autosave/DocumentStateSerializer.ts");
const { createDraggedAxes, createTappedAxes } = require("../src/shapes/AxesFactory.ts");
const { readAxesPreferences, writeAxesPreferences } = require("../src/shapes/AxesPreferences.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { DocumentRenderer } = require("../src/renderers/DocumentRenderer.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { PointerManager } = require("../src/core/PointerManager.ts");
const { ToolManager } = require("../src/core/ToolManager.ts");
const { SelectionTool } = require("../src/tools/SelectionTool.ts");
const { CoordinatePlaneTool } = require("../src/tools/CoordinatePlaneTool.ts");
const { EraserTool } = require("../src/tools/EraserTool.ts");
const { drawCoordinateAxes, AXES_GRID_COLOR, AXES_GRID_COLOR_BOARD } = require("../src/renderers/drawCoordinateAxes.ts");
const { PartialEraserTool } = require("../src/tools/PartialEraserTool.ts");

if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

const four = { firstQuadrant: false, numbers: false, grid: false };

/** Draws the axes into a recording context: the stroked segments, the written texts and each stroke's style. */
function recordAxes(axes, style = { lineWidth: 2 }) {
    const segments = [];
    const texts = [];
    const strokes = [];
    let from = null;
    const context = new Proxy({}, {
        get(target, name) {
            if (name in target) return target[name];
            if (name === "moveTo") return (x, y) => { from = { x, y }; };
            if (name === "lineTo") return (x, y) => { if (from) segments.push({ x1: from.x, y1: from.y, x2: x, y2: y }); from = { x, y }; };
            if (name === "fillText") return (text) => { texts.push(text); };
            if (name === "stroke") return () => { strokes.push({ color: target.strokeStyle, width: target.lineWidth }); };
            return () => {};
        },
        set(target, name, value) { target[name] = value; return true; }
    });
    drawCoordinateAxes(context, axes, style);

    return { segments, texts, strokes };
}

test("the axes' own grid is darker and thicker on a smart board, still lighter than the board's guide (user request 2026-12-28)", () => {
    const axes = new CoordinateAxes(400, 300, 50, { left: 5, right: 5, up: 5, down: 5 }, false, true, true);
    // The grid is the first stroke.
    assert.deepEqual(recordAxes(axes, { lineWidth: 2 }).strokes[0], { color: AXES_GRID_COLOR, width: 1 });
    assert.deepEqual(recordAxes(axes, { lineWidth: 3, board: true }).strokes[0], { color: AXES_GRID_COLOR_BOARD, width: 2 });
    const lightness = (hex) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
    assert.ok(lightness(AXES_GRID_COLOR_BOARD) > lightness("#94a3b8"), "lighter than the board's page guide");
    assert.ok(lightness(AXES_GRID_COLOR_BOARD) < lightness("#d1d5db"), "darker than the guide colour that did not show on the board");

    const board = new DocumentRenderer(new DrawingContext(), new Document(), "smartboard");
    assert.deepEqual(board.axesStyle(), { lineWidth: 3, board: true });
});

test("hidden numbers take their ticks with them; shown numbers have a tick at every unit (user request 2026-12-28)", () => {
    const axes = new CoordinateAxes(400, 300, 50, { left: 5, right: 5, up: 5, down: 5 }, false, false, true);
    // A tick crosses an axis at a whole unit from O (arrowheads' bases are as long, but sit at the axis ends).
    const atUnit = (value, origin) => { const k = (value - origin) / 50; return k !== 0 && Number.isInteger(k) && Math.abs(k) <= 5; };
    const ticks = ({ segments }) => segments.filter((s) =>
        (s.x1 === s.x2 && Math.abs(s.y2 - s.y1) === 10 && (s.y1 + s.y2) / 2 === 300 && atUnit(s.x1, 400)) ||
        (s.y1 === s.y2 && Math.abs(s.x2 - s.x1) === 10 && (s.x1 + s.x2) / 2 === 400 && atUnit(s.y1, 300)));

    const hidden = recordAxes(axes);
    assert.equal(ticks(hidden).length, 0, "no ticks without numbers");
    assert.ok(!hidden.texts.some((text) => /\d/.test(text)), "no numbers either");
    assert.deepEqual(hidden.texts, ["x", "y", "O"], "the axis names and O stay");

    axes.setShowNumbers(true);
    const shown = recordAxes(axes);
    assert.equal(ticks(shown).length, 20, "ten ticks on each axis, none at O");
    assert.equal(shown.texts.filter((text) => /\d/.test(text)).length, 20);
    // The axis lines themselves are drawn either way.
    assert.equal(hidden.segments.length, shown.segments.length - 20);
});

test("a tapped axes set sits on the grid with five units in every direction; first quadrant only right and up", () => {
    const axes = createTappedAxes(412, 288, four);
    assert.deepEqual([axes.getOriginX(), axes.getOriginY(), axes.getUnit()], [400, 300, 50]);
    assert.deepEqual(axes.getExtent(), { left: 5, right: 5, up: 5, down: 5 });
    assert.equal(axes.isFirstQuadrant(), false);
    assert.equal(axes.getShowNumbers(), false);
    assert.equal(axes.getShowGrid(), false);

    const first = createTappedAxes(412, 288, { firstQuadrant: true, numbers: true, grid: true });
    assert.deepEqual(first.getExtent(), { left: 0, right: 5, up: 5, down: 0 });
    assert.equal(first.isFirstQuadrant(), true);
    assert.equal(first.getShowNumbers(), true);
    assert.equal(first.getShowGrid(), true);
});

test("a tapped axes set fits a small screen: fewer units per axis, x and y may differ, smaller unit if needed, inside the area", () => {
    const inside = (axes, area) => {
        const bounds = axes.getBounds();
        assert.ok(bounds.minX >= area.minX && bounds.maxX <= area.maxX, `x ${bounds.minX}..${bounds.maxX}`);
        assert.ok(bounds.minY >= area.minY && bounds.maxY <= area.maxY, `y ${bounds.minY}..${bounds.maxY}`);
    };

    // Sığan geniş ekranda eski davranış aynen.
    const wide = createTappedAxes(412, 288, four, { minX: 0, minY: 0, maxX: 1600, maxY: 900 });
    assert.deepEqual([wide.getOriginX(), wide.getOriginY(), wide.getUnit()], [400, 300, 50]);
    assert.deepEqual(wide.getExtent(), { left: 5, right: 5, up: 5, down: 5 });

    // Telefon (392 px genişlik): birim 40, x ekseni kısa, y ekseni 5'er birim.
    const phone = { minX: 8, minY: 64, maxX: 344, maxY: 639 };
    const tapped = createTappedAxes(30, 600, four, phone);
    assert.equal(tapped.getUnit(), 40);
    assert.deepEqual(tapped.getExtent(), { left: 3, right: 4, up: 5, down: 5 });
    assert.equal(tapped.getOriginX() % 40, 0);
    assert.equal(tapped.getOriginY() % 40, 0);
    inside(tapped, phone);

    const firstPhone = createTappedAxes(200, 300, { firstQuadrant: true, numbers: true, grid: true }, phone);
    assert.equal(firstPhone.getUnit(), 50);
    assert.deepEqual(firstPhone.getExtent(), { left: 0, right: 5, up: 5, down: 0 });
    inside(firstPhone, phone);

    // Daha dar: birim 30'a iner, her yarı eksen en az 1.
    const tiny = { minX: 0, minY: 0, maxX: 150, maxY: 200 };
    const small = createTappedAxes(75, 100, four, tiny);
    assert.equal(small.getUnit(), 30);
    const extent = small.getExtent();
    assert.ok(Math.min(extent.left, extent.right, extent.up, extent.down) >= 1);
    inside(small, tiny);
});

test("a dragged axes set fills the rectangle: centred origin for four quadrants, bottom-left for the first", () => {
    const axes = createDraggedAxes(100, 100, 700, 500, four);
    assert.deepEqual([axes.getOriginX(), axes.getOriginY()], [400, 300]);
    // 300 px to the right: tips at most at the edge, half a unit beyond the last tick.
    assert.deepEqual(axes.getExtent(), { left: 5, right: 5, up: 3, down: 3 });
    const xAxis = axes.getXAxis();
    assert.ok(xAxis.x2 <= 700 && xAxis.x1 >= 100);

    const first = createDraggedAxes(700, 100, 100, 500, { ...four, firstQuadrant: true });
    assert.deepEqual([first.getOriginX(), first.getOriginY()], [100, 500]);
    assert.deepEqual(first.getExtent(), { left: 0, right: 11, up: 7, down: 0 });

    // A tiny rectangle still gives one unit in each direction.
    assert.deepEqual(createDraggedAxes(100, 100, 130, 120, four).getExtent(), { left: 1, right: 1, up: 1, down: 1 });
});

test("axes are grabbed only on their lines and selected only when a selection rectangle crosses a line", () => {
    const axes = new CoordinateAxes(400, 300);
    assert.equal(axes.hitTest(520, 303, 8), true, "on the x axis");
    assert.equal(axes.hitTest(398, 150, 8), true, "on the y axis");
    assert.equal(axes.hitTest(500, 200, 8), false, "empty first quadrant");
    assert.equal(axes.intersectsRect(450, 150, 600, 250), false, "a curve in the first quadrant");
    assert.equal(axes.intersectsRect(450, 250, 600, 350), true, "crosses the x axis");
});

test("switching quadrants opens and closes the left and lower halves; extents stay whole and bounded", () => {
    const axes = new CoordinateAxes(0, 0, 50, { left: 2, right: 4, up: 3, down: 1 });
    axes.setFirstQuadrant(true);
    assert.deepEqual(axes.getExtent(), { left: 0, right: 4, up: 3, down: 0 });
    axes.setFirstQuadrant(false);
    assert.deepEqual(axes.getExtent(), { left: 4, right: 4, up: 3, down: 3 });
    axes.setExtent({ left: -3, right: 0, up: 2.6, down: 99 });
    assert.deepEqual(axes.getExtent(), { left: 0, right: 1, up: 3, down: 40 });
});

test("axes are saved only when present, read back exactly, and old or broken records still open", () => {
    const serializer = new DocumentStateSerializer();
    const empty = serializer.serialize({ strokes: [], images: [], texts: [], axes: [] });
    assert.equal("axes" in empty, false, "drawings without axes keep the old format byte for byte");

    const axes = new CoordinateAxes(400, 300, 60, { left: 0, right: 6, up: 4, down: 0 }, true, true);
    const data = JSON.parse(JSON.stringify(serializer.serialize({ strokes: [], images: [], texts: [], axes: [axes] })));
    const restored = serializer.deserialize(data).axes;
    assert.equal(restored.length, 1);
    assert.deepEqual(restored[0].toJSON(), axes.toJSON());
    assert.equal(serializer.isEmpty({ strokes: [], images: [], texts: [], axes: [axes] }), false);

    const old = serializer.deserialize({ version: 1, strokes: [], images: [], texts: [] });
    assert.deepEqual(old.axes, []);
    const broken = serializer.deserialize({
        version: 1, strokes: [], images: [], texts: [],
        axes: [{ originX: "x" }, null, { ...axes.toJSON(), unit: 50 }]
    });
    assert.equal(broken.axes.length, 1, "only the broken axes are skipped");
});

test("adding axes and changing their options are undoable steps", () => {
    const document = new Document();
    const history = new HistoryManager(document);
    history.begin();
    document.getCurrentPage().addAxes(new CoordinateAxes(400, 300));
    history.commit();
    history.begin();
    document.getCurrentPage().getAxes()[0].setShowNumbers(true);
    history.commit();
    assert.equal(history.undo(), true);
    assert.equal(document.getCurrentPage().getAxes()[0].getShowNumbers(), false);
    assert.equal(history.undo(), true);
    assert.equal(document.getCurrentPage().getAxes().length, 0);
    assert.equal(history.redo(), true);
    assert.equal(document.getCurrentPage().getAxes().length, 1);
    assert.equal(document.getCurrentPage().isEmpty(), false);
    document.clearCurrentPage();
    assert.equal(document.getCurrentPage().isEmpty(), true);
});

// --- Araçlarla: gerçek seçim ve şekil aracı, sahte tuval ve DOM ---

class ElementStub extends EventTarget {
    style = {};
    hidden = false;
    attributes = {};
    classes = new Set();
    classList = {
        toggle: (name, force) => ((force ?? !this.classes.has(name)) ? this.classes.add(name) : this.classes.delete(name)),
        contains: (name) => this.classes.has(name)
    };
    setAttribute(name, value) { this.attributes[name] = value; }
    remove() {}
    click() { this.dispatchEvent(Object.assign(new Event("click"), { preventDefault() {}, stopPropagation() {} })); }
}

class CanvasStub extends ElementStub {
    captures = new Set();
    setPointerCapture(id) { this.captures.add(id); }
    hasPointerCapture(id) { return this.captures.has(id); }
    releasePointerCapture(id) { this.captures.delete(id); }
}

function fixture(t) {
    const previous = {
        window: Object.getOwnPropertyDescriptor(global, "window"),
        document: Object.getOwnPropertyDescriptor(global, "document")
    };
    const local = new Map();
    global.window = Object.assign(new EventTarget(), {
        localStorage: {
            getItem: (key) => local.get(key) ?? null,
            setItem: (key, value) => local.set(key, value),
            removeItem: (key) => local.delete(key)
        }
    });
    const elements = [];
    global.document = {
        createElement: () => {
            const element = new ElementStub();
            elements.push(element);
            return element;
        },
        body: { appendChild() {} }
    };
    const canvas = new CanvasStub();
    const context = new DrawingContext(canvas, {});
    const document = new Document();
    const renderer = new DocumentRenderer(context, document);
    t.mock.method(renderer, "render", () => {});
    const history = new HistoryManager(document);
    const selection = new SelectionTool(context, document, renderer, history);
    const tools = new ToolManager();
    const plane = new CoordinatePlaneTool(context, document, renderer, history, tools, selection);
    new PointerManager(canvas, tools, context.getViewport());
    tools.setTool(plane);
    t.after(() => {
        tools.getActiveTool().deactivate();
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(global, key, descriptor);
            else delete global[key];
        }
    });
    return {
        canvas, context, document, renderer, history, selection, plane, tools, local,
        axes: () => document.getCurrentPage().getAxes(),
        button: (label) => elements.find((element) => element.attributes["aria-label"] === label),
        send(type, id, x, y, pointerType = "mouse") {
            canvas.dispatchEvent(Object.assign(new Event(type), {
                pointerId: id, pointerType, button: 0, pressure: 0.5,
                offsetX: x, offsetY: y, clientX: x, clientY: y,
                shiftKey: false, ctrlKey: false, metaKey: false
            }));
        },
        tap(x, y, pointerType = "mouse") {
            this.send("pointerdown", 1, x, y, pointerType);
            this.send("pointerup", 1, x, y, pointerType);
        },
        drag(x1, y1, x2, y2, pointerType = "mouse") {
            this.send("pointerdown", 1, x1, y1, pointerType);
            this.send("pointermove", 1, (x1 + x2) / 2, (y1 + y2) / 2, pointerType);
            this.send("pointermove", 1, x2, y2, pointerType);
            this.send("pointerup", 1, x2, y2, pointerType);
        }
    };
}

for (const pointerType of ["mouse", "touch", "pen"]) {
    test(`${pointerType}: tapping with the axes tool places one undoable axes set and selects it`, (t) => {
        const f = fixture(t);
        f.tap(412, 288, pointerType);
        assert.equal(f.axes().length, 1);
        assert.deepEqual([f.axes()[0].getOriginX(), f.axes()[0].getOriginY()], [400, 300]);
        assert.equal(f.tools.getActiveTool(), f.selection, "it is selected afterwards");
        assert.deepEqual(f.renderer.getSelectionBounds(), f.axes()[0].getBounds());
        assert.equal(f.button("Sayılar").hidden, false, "the option buttons appear");
        assert.equal(f.history.undo(), true);
        assert.equal(f.axes().length, 0);
    });
}

test("on a phone-sized canvas a tapped plane fits the screen above the toolbar", (t) => {
    const f = fixture(t);
    Object.assign(f.canvas, { clientWidth: 392, clientHeight: 735 });
    f.tap(40, 620, "touch");
    const axes = f.axes()[0];
    assert.equal(axes.getUnit(), 40);
    assert.deepEqual(axes.getExtent(), { left: 3, right: 4, up: 5, down: 5 });
    const bounds = axes.getBounds();
    assert.ok(bounds.minX >= 8 && bounds.maxX <= 392 - 48 && bounds.minY >= 64 && bounds.maxY <= 735 - 96, JSON.stringify(bounds));
});

test("dragging with the axes tool fills the dragged rectangle", (t) => {
    const f = fixture(t);
    f.drag(100, 100, 700, 500);
    assert.deepEqual(f.axes()[0].getExtent(), { left: 5, right: 5, up: 3, down: 3 });
});

test("option buttons change the selected axes, are undoable, and the last choice is used for new axes", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    assert.equal(axes.getShowGrid(), true, "the grid is on at first use");
    f.button("Sayılar").click();
    f.button("Izgara").click();
    f.button("Yalnız I. bölge").click();
    assert.equal(axes.getShowNumbers(), true);
    assert.equal(axes.getShowGrid(), false);
    assert.equal(axes.isFirstQuadrant(), true);
    assert.equal(f.button("Sayılar").attributes["aria-pressed"], "true");
    assert.equal(f.button("Izgara").attributes["aria-pressed"], "false");
    assert.equal(f.button("Yalnız I. bölge").title, "Dört Bölge");
    assert.deepEqual(readAxesPreferences(), { firstQuadrant: true, numbers: true, grid: false, axes: true });

    assert.equal(f.history.undo(), true);
    assert.equal(f.axes()[0].isFirstQuadrant(), false, "one undo takes back one option");

    f.tools.setTool(f.plane);
    f.tap(1000, 600);
    const second = f.axes()[1];
    assert.equal(second.isFirstQuadrant(), true);
    assert.equal(second.getShowNumbers(), true);
    assert.equal(second.getShowGrid(), false);
});

test("a fresh device starts with four quadrants, numbers off and the axes' own grid on", (t) => {
    fixture(t);
    const fresh = { firstQuadrant: false, numbers: false, grid: true, axes: true };
    assert.deepEqual(readAxesPreferences(), fresh);
    window.localStorage.setItem("draw:axes-options", "{bozuk");
    assert.deepEqual(readAxesPreferences(), fresh);
    writeAxesPreferences({ firstQuadrant: false, numbers: true, grid: false });
    assert.equal(readAxesPreferences().numbers, true);
});

test("edge handles lengthen one half-axis by whole units; corners scale the whole set proportionally", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    const bounds = axes.getBounds();
    // Right edge handle (middle of the right side) dragged two units to the right.
    const midY = (bounds.minY + bounds.maxY) / 2;
    f.send("pointerdown", 2, bounds.maxX, midY);
    f.send("pointermove", 2, bounds.maxX + 100, midY);
    f.send("pointerup", 2, bounds.maxX + 100, midY);
    assert.deepEqual(axes.getExtent(), { left: 5, right: 7, up: 5, down: 5 });
    assert.equal(axes.getUnit(), 50, "an edge never changes the unit");

    // Bottom-right corner pulled out: unit grows by the same factor, the top-left corner stays.
    const before = axes.getBounds();
    const width = before.maxX - before.minX;
    f.send("pointerdown", 3, before.maxX, before.maxY);
    f.send("pointermove", 3, before.minX + width * 1.5, before.minY + (before.maxY - before.minY) * 1.5);
    f.send("pointerup", 3, before.minX + width * 1.5, before.minY + (before.maxY - before.minY) * 1.5);
    assert.ok(Math.abs(axes.getUnit() - 75) < 1e-9);
    assert.deepEqual(axes.getExtent(), { left: 5, right: 7, up: 5, down: 5 }, "a corner keeps the extents");
    const after = axes.getBounds();
    assert.ok(Math.abs(after.minX - before.minX) < 1e-9 && Math.abs(after.minY - before.minY) < 1e-9);
    assert.equal(f.history.undo(), true);
    assert.equal(axes === f.axes()[0] ? axes.getUnit() : f.axes()[0].getUnit(), 50);
});

test("moving the selected axes keeps the origin on the grid", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const bounds = f.axes()[0].getBounds();
    // Grab the selection border (top edge, away from the handles) and move by an odd amount.
    f.send("pointerdown", 2, bounds.minX + 60, bounds.minY);
    f.send("pointermove", 2, bounds.minX + 60 + 37, bounds.minY + 61);
    f.send("pointerup", 2, bounds.minX + 60 + 37, bounds.minY + 61);
    assert.deepEqual([f.axes()[0].getOriginX(), f.axes()[0].getOriginY()], [450, 350]);
});

test("clicking an axis line selects it; clicking inside the quadrant selects the curve drawn there", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const curve = new Stroke("#ff0000", 6, 1);
    for (const x of [450, 480, 510]) curve.addPoint(new Point(x, 200, 0.5));
    f.document.getCurrentPage().addStroke(curve);
    f.selection.cancel();
    f.tap(480, 200);
    const curveBounds = f.renderer.getSelectionBounds();
    assert.ok(curveBounds.maxX - curveBounds.minX < 100, "only the curve is selected");
    f.selection.cancel();
    f.tap(600, 301);
    assert.deepEqual(f.renderer.getSelectionBounds(), f.axes()[0].getBounds());
    f.selection.deleteSelection();
    assert.equal(f.axes().length, 0);
    assert.equal(f.document.getCurrentPage().getStrokes().length, 1);
});

test("Çizgi Silgi removes the whole axes set from its line; Normal Silgi leaves it alone", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    f.selection.cancel();
    const normal = new PartialEraserTool(f.context, f.document, f.renderer, f.history);
    f.tools.setTool(normal);
    f.tap(600, 300);
    assert.equal(f.axes().length, 1, "Normal Silgi does not touch the axes");
    const strokeEraser = new EraserTool(f.context, f.document, f.renderer, f.history);
    f.tools.setTool(strokeEraser);
    f.tap(600, 300);
    assert.equal(f.axes().length, 0);
    assert.equal(f.history.undo(), true);
    assert.equal(f.axes().length, 1);
});

test("the left and bottom handles sit outside the negative arrows and can close those halves completely", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    const bounds = axes.getBounds();
    assert.ok(bounds.minX < axes.getXAxis().x1 && bounds.maxY > axes.getYAxis().y1, "arrow tips are inside the box");
    const midY = (bounds.minY + bounds.maxY) / 2;
    f.send("pointerdown", 2, bounds.minX, midY);
    f.send("pointermove", 2, 420, midY);
    f.send("pointerup", 2, 420, midY);
    assert.equal(axes.getExtent().left, 0);
    const closed = axes.getBounds();
    f.send("pointerdown", 3, closed.minX, (closed.minY + closed.maxY) / 2);
    f.send("pointermove", 3, closed.minX - 100, (closed.minY + closed.maxY) / 2);
    f.send("pointerup", 3, closed.minX - 100, (closed.minY + closed.maxY) / 2);
    assert.equal(axes.getExtent().left, 2, "two units back out");
});

test("hiding the axes leaves only the grid; axes and grid never disappear together; the choice is remembered", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    assert.equal(f.button("Eksenler").attributes["aria-pressed"], "true");
    assert.equal(f.button("Eksenler").title, "Eksenleri Gizle");
    f.button("Izgara").click();
    assert.equal(axes.getShowGrid(), false);
    f.button("Eksenler").click();
    assert.equal(axes.getShowAxes(), false);
    assert.equal(axes.getShowGrid(), true, "hiding the axes turns the grid back on");
    assert.equal(f.button("Sayılar").disabled, true, "numbers go with the axes");
    assert.deepEqual(readAxesPreferences(), { firstQuadrant: false, numbers: false, grid: true, axes: false });

    // Hidden axes are grabbed on the grid lines (the empty axis line no longer counts as an axis).
    assert.equal(axes.hitTest(475, 325, 8), false, "inside a cell, not on a line");
    assert.equal(axes.hitTest(450, 330, 8), true, "on a grid line");
    assert.equal(axes.intersectsRect(410, 210, 440, 240), false, "a rectangle inside one cell");

    f.button("Izgara").click();
    assert.equal(axes.getShowGrid(), false);
    assert.equal(axes.getShowAxes(), true, "turning the grid off brings the axes back");

    f.tools.setTool(f.plane);
    f.button("Eksenler");
    f.tap(1000, 600);
    assert.equal(f.axes()[1].getShowAxes(), true);
    assert.equal(f.axes()[1].getShowGrid(), false);

    const saved = CoordinateAxes.fromJSON({ ...axes.toJSON(), axes: false, grid: true });
    assert.equal(saved.getShowAxes(), false);
    const older = { ...axes.toJSON() };
    delete older.axes;
    assert.equal(CoordinateAxes.fromJSON(older).getShowAxes(), true, "records without the field show their axes");
});

test("dragging the origin handle moves O by whole units inside a fixed frame; right and up keep at least one unit", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    const gridFrame = () => {
        const { left, right, up, down } = axes.getExtent();
        const u = axes.getUnit();
        return [axes.getOriginX() - left * u, axes.getOriginX() + right * u,
            axes.getOriginY() - up * u, axes.getOriginY() + down * u];
    };
    const frame = gridFrame();
    // Seçim çerçevesi (tutucu) da hiç değişmez; O sol ya da alt kenara gelince de (kullanıcı bildirimi, 2026-12-25).
    const bounds = () => Object.values(axes.getBounds()).map((value) => Math.round(value * 1e6) / 1e6);
    const holder = bounds();

    // Two units right and one unit up (a little off the exact step).
    f.send("pointerdown", 2, 400, 300, "touch");
    f.send("pointermove", 2, 470, 280, "touch");
    f.send("pointermove", 2, 506, 262, "touch");
    f.send("pointerup", 2, 506, 262, "touch");
    assert.deepEqual([axes.getOriginX(), axes.getOriginY()], [500, 250]);
    assert.deepEqual(axes.getExtent(), { left: 7, right: 3, up: 4, down: 6 });
    assert.deepEqual(gridFrame(), frame, "the frame stays where it was");

    // Far beyond the bottom-left corner: O stops at the corner, the set becomes first quadrant.
    f.send("pointerdown", 3, 500, 250);
    f.send("pointermove", 3, -2000, 4000);
    f.send("pointerup", 3, -2000, 4000);
    assert.deepEqual(axes.getExtent(), { left: 0, right: 10, up: 10, down: 0 });
    assert.deepEqual(bounds(), holder, "the holder grew when O reached the left and bottom edges");
    assert.equal(axes.isFirstQuadrant(), true);
    assert.equal(f.button("Yalnız I. bölge").attributes["aria-pressed"], "true");

    // Far beyond the top-right corner: one unit stays to the right and above.
    f.send("pointerdown", 4, axes.getOriginX(), axes.getOriginY());
    f.send("pointermove", 4, 5000, -5000);
    f.send("pointerup", 4, 5000, -5000);
    assert.deepEqual(axes.getExtent(), { left: 9, right: 1, up: 1, down: 9 });
    assert.deepEqual(gridFrame(), frame);
    assert.deepEqual(bounds(), holder);

    assert.equal(f.history.undo(), true);
    assert.deepEqual(f.axes()[0].getExtent(), { left: 0, right: 10, up: 10, down: 0 }, "each drag is one undo step");
});

test("with the axes hidden there is no origin handle: pressing at O does not move it", (t) => {
    const f = fixture(t);
    f.tap(400, 300);
    const axes = f.axes()[0];
    f.button("Eksenler").click();
    f.send("pointerdown", 2, 400, 300);
    f.send("pointermove", 2, 500, 200);
    f.send("pointerup", 2, 500, 200);
    assert.deepEqual([axes.getOriginX(), axes.getOriginY()], [400, 300]);
    assert.deepEqual(axes.getExtent(), { left: 5, right: 5, up: 5, down: 5 });
});
