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

const { Document } = require("../src/document/Document.ts");
const { DocumentImage } = require("../src/document/DocumentImage.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { DocumentRenderer } = require("../src/renderers/DocumentRenderer.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { PointerManager } = require("../src/core/PointerManager.ts");
const { ToolManager } = require("../src/core/ToolManager.ts");
const { SelectionTool } = require("../src/tools/SelectionTool.ts");
const { PenTool } = require("../src/tools/PenTool.ts");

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
    const image = new DocumentImage("data:image/png;base64,test", 100, 100, 400, 400);
    document.getCurrentPage().addImage(image);
    const renderer = new DocumentRenderer(context, document);
    // Keep real selection geometry and history; skip pixel rendering in Node.
    t.mock.method(renderer, "render", () => {});
    const history = new HistoryManager(document);
    const selection = new SelectionTool(context, document, renderer, history);
    const pen = new PenTool(context, document, renderer, history);
    const tools = new ToolManager();
    new PointerManager(canvas, tools, context.getViewport());
    tools.setTool(selection);
    t.after(() => {
        tools.getActiveTool().deactivate();
        for (const [key, descriptor] of Object.entries(previous)) {
            if (descriptor) Object.defineProperty(global, key, descriptor);
            else delete global[key];
        }
    });
    return {
        canvas, document, image, renderer, history, selection, pen, tools, viewport: context.getViewport(),
        send(type, id, x, y, pointerType = "touch") {
            canvas.dispatchEvent(Object.assign(new Event(type), {
                pointerId: id, pointerType, button: 0, pressure: 0.5,
                offsetX: x, offsetY: y, clientX: x, clientY: y,
                shiftKey: false, ctrlKey: false, metaKey: false
            }));
        }
    };
}

for (const pointerType of ["touch", "pen", "mouse"]) {
    for (const endEvent of ["pointerup", "pointercancel"]) {
        test(`selection accepts a new ${pointerType} gesture after ${endEvent} reaches another tool`, (t) => {
            const f = fixture(t);
            f.send("pointerdown", 1, 20, 20, pointerType);
            f.send("pointermove", 1, 60, 60, pointerType);
            f.tools.setTool(f.pen);
            f.send(endEvent, 1, 60, 60, pointerType);
            f.tools.setTool(f.selection);
            const nextId = pointerType === "mouse" ? 1 : 2;
            f.send("pointerdown", nextId, 250, 250, pointerType);
            f.send("pointerup", nextId, 250, 250, pointerType);

            assert.deepEqual(f.renderer.getSelectionBounds(), { minX: 100, minY: 100, maxX: 500, maxY: 500 });
            assert.equal(f.history.canUndo(), false);
            assert.equal(f.canvas.captures.size, 0);
        });
    }
}

for (const gesture of ["select", "drag", "resize"]) {
    test(`switching away and back during touch ${gesture} ends the old gesture and preserves undo`, (t) => {
        const f = fixture(t);
        if (gesture === "select") {
            f.send("pointerdown", 1, 20, 20);
            f.send("pointermove", 1, 60, 60);
        } else {
            f.selection.selectImage(f.image);
            if (gesture === "drag") {
                f.send("pointerdown", 1, 200, 100);
                f.send("pointermove", 1, 220, 130);
                f.send("pointermove", 1, 270, 160);
            } else {
                f.send("pointerdown", 1, 500, 500);
                f.send("pointermove", 1, 600, 600);
            }
        }
        const expected = f.document.createSnapshot();
        f.tools.setTool(f.pen);
        f.tools.setTool(f.selection);
        assert.equal(f.renderer.getSelectionBounds(), null);
        const marquee = t.mock.method(f.renderer, "setSelectionBounds");

        // The original finger is still on the canvas when selection becomes active again.
        f.send("pointermove", 1, 700, 700);
        f.send("pointerup", 1, 750, 750);
        assert.equal(marquee.mock.callCount(), 0, "the old touch must not redraw a selection rectangle");
        assert.equal(f.renderer.getSelectionBounds(), null, "the old touch must not select objects");
        assert.equal(f.document.snapshotsMatch(expected, f.document.createSnapshot()), true);
        assert.equal(f.history.canUndo(), gesture !== "select");

        if (gesture !== "select") {
            assert.equal(f.history.undo(), true);
            const restored = f.document.getCurrentPage().getImages()[0];
            assert.deepEqual([restored.getX(), restored.getY(), restored.getWidth(), restored.getHeight()], [100, 100, 400, 400]);
            assert.equal(f.history.canUndo(), false, "switching tools must not create extra undo entries");
        }
        f.send("pointerdown", 2, 250, 250);
        f.send("pointerup", 2, 250, 250);
        assert.deepEqual(f.renderer.getSelectionBounds(), { minX: 100, minY: 100, maxX: 500, maxY: 500 });
        assert.equal(f.canvas.captures.size, 0);
    });
}

for (const pointerType of ["touch", "pen", "mouse"]) {
    for (const handle of ["corner", "edge"]) {
        for (const scale of [0.25, 1, 4]) {
            test(`${pointerType} ${handle} resize finishes at the release position and remains undoable at zoom ${scale}`, (t) => {
                const f = fixture(t);
                f.viewport.zoomAt(0, 0, scale);
                f.viewport.panBy(35, 60);
                f.selection.selectImage(f.image);
                const y = handle === "corner" ? 500 : 300;
                const send = (type, x, worldY) => f.send(type, 1,
                    f.viewport.worldToScreenX(x), f.viewport.worldToScreenY(worldY), pointerType);
                // Köşe orantılı boyutlandırır; tek resimde kenar tutamacı kırpar: çerçeve aynı kalır, sağdan gizlenir.
                send("pointerdown", 500, y);
                send("pointermove", handle === "corner" ? 600 : 420, handle === "corner" ? 600 : y);
                send("pointerup", handle === "corner" ? 650 : 350, handle === "corner" ? 650 : y);

                const expected = handle === "corner" ? [100, 100, 550, 550, 0] : [100, 100, 400, 400, 0.375];
                const geometry = (image) => [image.getX(), image.getY(), image.getWidth(), image.getHeight(), image.getCrop().right];
                assert.deepEqual(geometry(f.image), expected, "resize retained its preview instead of the release position");
                assert.equal(f.canvas.captures.size, 0);
                assert.equal(f.history.undo(), true);
                assert.deepEqual(geometry(f.document.getCurrentPage().getImages()[0]), [100, 100, 400, 400, 0]);
                assert.equal(f.history.canUndo(), false, "one gesture created multiple undo entries");
                assert.equal(f.history.redo(), true);
                assert.deepEqual(geometry(f.document.getCurrentPage().getImages()[0]), expected);
            });
        }
    }

    test(`${pointerType} resize accepts a release with no intermediate move event`, (t) => {
        const f = fixture(t);
        f.selection.selectImage(f.image);
        f.send("pointerdown", 1, 500, 500, pointerType);
        f.send("pointerup", 1, 650, 650, pointerType);
        assert.deepEqual([f.image.getWidth(), f.image.getHeight()], [550, 550]);
        assert.equal(f.history.canUndo(), true);
    });

    test(`${pointerType} resizing near a handle preserves the grabbed offset`, (t) => {
        const f = fixture(t);
        f.selection.selectImage(f.image);
        // Grab within the handle's touch/click area, away from its exact center.
        f.send("pointerdown", 1, 494, 494, pointerType);
        f.send("pointerup", 1, 494, 494, pointerType);
        assert.deepEqual([f.image.getWidth(), f.image.getHeight()], [400, 400]);
        assert.equal(f.history.canUndo(), false, "tapping a resize handle changed the drawing");

        f.send("pointerdown", 2, 494, 494, pointerType);
        f.send("pointermove", 2, 594, 594, pointerType);
        f.send("pointerup", 2, 644, 644, pointerType);
        assert.deepEqual([f.image.getX(), f.image.getY(), f.image.getWidth(), f.image.getHeight()], [100, 100, 550, 550]);
    });
}

test("cancelled touch resize keeps the visible geometry without using the cancellation position", (t) => {
    const f = fixture(t);
    f.selection.selectImage(f.image);
    f.send("pointerdown", 1, 500, 500);
    f.send("pointermove", 1, 600, 600);
    const expected = f.document.createSnapshot();
    f.send("pointercancel", 1, 0, 0);
    assert.equal(f.document.snapshotsMatch(expected, f.document.createSnapshot()), true);
    assert.equal(f.history.undo(), true);
    assert.deepEqual([f.document.getCurrentPage().getImages()[0].getWidth(),
        f.document.getCurrentPage().getImages()[0].getHeight()], [400, 400]);
    f.send("pointerdown", 2, 20, 20);
    f.send("pointerup", 2, 20, 20);
    assert.equal(f.renderer.getSelectionBounds(), null, "cancelled resize blocked the next touch gesture");
});

// Kenardan kırpma (kullanıcı isteği 2026-12-21): tek resim seçiliyken kenar ortasındaki tutamaçlar resmi küçültmeden o
// kenardan gizler; geri çekince gizlenen kısım görünür; köşeler orantılı boyutlandırmayı sürdürür.

const visibleOf = (image) => {
    const rect = image.getVisibleRect();
    return [rect.x, rect.y, rect.width, rect.height].map((value) => Math.round(value * 1000) / 1000);
};
const frameOf = (image) => [image.getX(), image.getY(), image.getWidth(), image.getHeight()];

for (const [handle, start, end, expectedVisible] of [
    ["bottom", [300, 500], [300, 380], [100, 100, 400, 280]],
    ["top", [300, 100], [300, 160], [100, 160, 400, 340]],
    ["left", [100, 300], [190, 300], [190, 100, 310, 400]],
    ["right", [500, 300], [450, 300], [100, 100, 350, 400]]
]) {
    test(`the ${handle} edge handle crops a single image without resizing it`, (t) => {
        const f = fixture(t);
        f.selection.selectImage(f.image);
        f.send("pointerdown", 1, ...start);
        f.send("pointermove", 1, ...end);
        f.send("pointerup", 1, ...end);

        assert.deepEqual(frameOf(f.image), [100, 100, 400, 400], "the frame (photo scale) must not change");
        assert.deepEqual(visibleOf(f.image), expectedVisible);
        assert.deepEqual(f.renderer.getSelectionBounds(), {
            minX: expectedVisible[0], minY: expectedVisible[1],
            maxX: expectedVisible[0] + expectedVisible[2], maxY: expectedVisible[1] + expectedVisible[3]
        }, "selection and handles follow the visible part");

        // Aynı tutamacı geri çekmek gizlenen kısmı açar; çerçevenin dışına açılmaz, resim gerilmez.
        f.send("pointerdown", 2, ...end);
        f.send("pointermove", 2, ...start);
        f.send("pointerup", 2, start[0] + (start[0] - end[0]) * 3, start[1] + (start[1] - end[1]) * 3);
        assert.deepEqual(frameOf(f.image), [100, 100, 400, 400]);
        assert.deepEqual(visibleOf(f.image), [100, 100, 400, 400]);
        assert.equal(f.image.isCropped(), false);
    });
}

test("cropping keeps a minimum visible size and stays undoable", (t) => {
    const f = fixture(t);
    f.selection.selectImage(f.image);
    f.send("pointerdown", 1, 300, 500);
    f.send("pointerup", 1, 300, 20);
    assert.deepEqual(visibleOf(f.image), [100, 100, 400, 20]);
    assert.equal(f.history.undo(), true);
    assert.equal(f.document.getCurrentPage().getImages()[0].isCropped(), false);
    assert.equal(f.history.redo(), true);
    assert.deepEqual(visibleOf(f.document.getCurrentPage().getImages()[0]), [100, 100, 400, 20]);
});

test("the hidden part is drawn faded only while an edge is being dragged", (t) => {
    const f = fixture(t);
    const preview = t.mock.method(f.renderer, "setCropPreview");
    f.selection.selectImage(f.image);
    f.send("pointerdown", 1, 300, 500);
    assert.equal(preview.mock.calls.at(-1).arguments[0], f.image);
    f.send("pointermove", 1, 300, 400);
    f.send("pointerup", 1, 300, 400);
    assert.equal(preview.mock.calls.at(-1).arguments[0], null);

    f.send("pointerdown", 2, 500, 400);
    assert.equal(preview.mock.calls.at(-1).arguments[0], null, "a corner handle is not a crop");
    f.send("pointerup", 2, 520, 420);
});

test("a corner handle scales a cropped image together with its crop", (t) => {
    const f = fixture(t);
    f.selection.selectImage(f.image);
    f.send("pointerdown", 1, 300, 500);
    f.send("pointerup", 1, 300, 300);
    assert.deepEqual(visibleOf(f.image), [100, 100, 400, 200]);

    // Görünen kısmın sağ alt köşesi (500, 300) 1,5 katına çekilir.
    f.send("pointerdown", 2, 500, 300);
    f.send("pointerup", 2, 700, 400);
    assert.deepEqual(visibleOf(f.image), [100, 100, 600, 300]);
    assert.deepEqual(frameOf(f.image), [100, 100, 600, 600]);
    assert.equal(f.image.getCrop().bottom, 0.5);
});

test("taps on the hidden part of a cropped image do not select it", (t) => {
    const f = fixture(t);
    f.selection.selectImage(f.image);
    f.send("pointerdown", 1, 300, 500);
    f.send("pointerup", 1, 300, 300);
    f.send("pointerdown", 2, 20, 20);
    f.send("pointerup", 2, 20, 20);
    assert.equal(f.renderer.getSelectionBounds(), null);

    f.send("pointerdown", 3, 300, 420);
    f.send("pointerup", 3, 300, 420);
    assert.equal(f.renderer.getSelectionBounds(), null, "the hidden part is not part of the image any more");
    f.send("pointerdown", 4, 300, 200);
    f.send("pointerup", 4, 300, 200);
    assert.deepEqual(f.renderer.getSelectionBounds(), { minX: 100, minY: 100, maxX: 500, maxY: 300 });
});

test("with several objects selected an edge handle still stretches them", (t) => {
    const f = fixture(t);
    const second = new DocumentImage("data:image/png;base64,second", 600, 100, 100, 400);
    f.document.getCurrentPage().addImage(second);
    f.send("pointerdown", 1, 50, 50);
    f.send("pointermove", 1, 800, 800);
    f.send("pointerup", 1, 800, 800);
    assert.deepEqual(f.renderer.getSelectionBounds(), { minX: 100, minY: 100, maxX: 700, maxY: 500 });

    f.send("pointerdown", 2, 700, 300);
    f.send("pointerup", 2, 1000, 300);
    assert.deepEqual(frameOf(f.image), [100, 100, 600, 400]);
    assert.deepEqual(frameOf(second), [850, 100, 150, 400]);
    assert.equal(f.image.isCropped() || second.isCropped(), false);
});

test("photo navigation buttons sit at the left middle of the visible part of the linked photo", (t) => {
    const f = fixture(t);
    f.selection.setPhotoNavigator({ isLinkedHolder: (candidate) => candidate === f.image, canStepPhoto: () => true, requestStepPhoto() {} });
    const buttons = [];
    const create = global.document.createElement;
    global.document.createElement = () => {
        const element = create();
        buttons.push(element);
        return element;
    };
    f.selection.selectImage(f.image);
    const navButtons = () => buttons.filter((button) => /Fotoğraf/.test(button.title ?? ""));
    const positions = () => navButtons().map((button) => [button.style.left, button.style.top]);
    // Görünen kısmın sol kenarından 40 birim içeride, dikey ortasının 26 birim üstünde ve altında (ölçek 1, başlık yok).
    const expected = () => {
        const visible = f.image.getVisibleRect();
        const midY = visible.y + visible.height / 2;
        return [[`${visible.x + 40}px`, `${midY - 26}px`], [`${visible.x + 40}px`, `${midY + 26}px`]];
    };
    const uncropped = positions();
    assert.equal(uncropped.length, 2);
    assert.deepEqual(uncropped, [["140px", "274px"], ["140px", "326px"]], "uncropped: left middle of the frame");

    // Alttan, üstten ve soldan kırpınca düğmeler görünen kısımla birlikte kayar; sağdan kırpmak onları oynatmaz.
    for (const [start, end] of [[[300, 500], [300, 300]], [[300, 100], [300, 150]], [[100, 200], [200, 200]]]) {
        f.send("pointerdown", 1, ...start);
        f.send("pointermove", 1, ...end);
        assert.deepEqual(positions(), expected(), "buttons follow the visible part while dragging");
        f.send("pointerup", 1, ...end);
        assert.deepEqual(positions(), expected());
    }
    assert.deepEqual(positions(), [["240px", "199px"], ["240px", "251px"]]);
    const afterLeftCrop = positions();
    f.send("pointerdown", 1, 500, 200);
    f.send("pointerup", 1, 450, 200);
    assert.deepEqual(positions(), afterLeftCrop, "cropping the right edge does not move the buttons");

    // Kırpma tutamaçlarla geri açılınca düğmeler çerçevenin sol ortasına döner.
    for (const [start, end] of [[[200, 225], [0, 225]], [[275, 150], [275, 0]], [[275, 300], [275, 700]]]) {
        f.send("pointerdown", 1, ...start);
        f.send("pointerup", 1, ...end);
    }
    assert.equal(f.image.isCropped(), true, "only the right edge is still cropped");
    assert.deepEqual(positions(), uncropped);
});
