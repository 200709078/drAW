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
const { Point } = require("../src/document/Point.ts");
const { Stroke } = require("../src/document/Stroke.ts");
const { DrawingContext } = require("../src/models/DrawingContext.ts");
const { EraserTool } = require("../src/tools/EraserTool.ts");
const { PartialEraserTool } = require("../src/tools/PartialEraserTool.ts");
const { HistoryManager } = require("../src/core/HistoryManager.ts");
const { AutoSaveManager } = require("../src/autosave/AutoSaveManager.ts");
const { DrawingRepository } = require("../src/storage/DrawingRepository.ts");
const { LinkedPhotoManager } = require("../src/photos/LinkedPhotoManager.ts");
if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

function fixture(t) {
    const local = new Map();
    const globals = { window: Object.getOwnPropertyDescriptor(global, "window"), document: Object.getOwnPropertyDescriptor(global, "document") };
    const elements = [];
    global.document = {
        createElement: () => {
            const classes = new Set();
            const listeners = {};
            const element = {
                classList: {
                    add: (name) => classes.add(name),
                    remove: (name) => classes.delete(name),
                    contains: (name) => classes.has(name),
                    toggle: (name, force) => ((force ?? !classes.has(name)) ? classes.add(name) : classes.delete(name))
                },
                addEventListener: (type, listener) => { listeners[type] = listener; },
                setAttribute() {},
                removeAttribute() {},
                dispatch: (type) => listeners[type]?.({ preventDefault() {}, stopPropagation() {} })
            };
            elements.push(element);
            return element;
        },
        body: { appendChild() {} }
    };
    global.window = {
        innerWidth: 1280,
        innerHeight: 800,
        localStorage: {
            getItem: (key) => local.get(key) ?? null,
            setItem: (key, value) => local.set(key, value),
            removeItem: (key) => local.delete(key)
        },
        drAWDesktop: { photoFolder: {
            async selectPhoto() { return { folderPath: "/photos", fileName: "1.png" }; },
            async listPhotos() { return ["1.png", "2.png", "3.png"]; },
            async readPhoto(_folder, name) { return { dataUrl: `data:image/png;base64,${name}`, width: 100, height: 100 }; }
        } }
    };
    const records = new Map();
    const storage = {
        async save(record) { records.set(record.getId(), record); },
        async list() { return [...records.values()]; },
        async delete(id) { records.delete(id); }
    };
    const document = new Document();
    const history = new HistoryManager(document);
    const auto = new AutoSaveManager(new DrawingRepository(storage), document, history);
    const photos = new LinkedPhotoManager(document, { render() {} }, () => auto.markDirty());
    photos.setHistoryManager(history);
    photos.setActiveDrawingSource(() => auto.getActiveDocument()?.getId() ?? null);
    t.after(() => {
        auto.stopAutoSave();
        for (const [key, descriptor] of Object.entries(globals)) {
            if (descriptor) Object.defineProperty(global, key, descriptor);
            else delete global[key];
        }
    });
    return {
        photos, auto, document, history, local, storage, records,
        // Sağ üstteki bağ etiketi (LinkedPhotoManager'ın oluşturduğu ilk öğe).
        status: elements[0],
        // Bağ kendiliğinden kopunca çıkan kısa not (ilk gerektiğinde oluşturulan ikinci öğe).
        notice: () => elements[1],
        storedPhoto: () => records.get(auto.getActiveDocument().getId()).getCanvasState().getData().images[0].dataUrl,
        linkedName: () => JSON.parse(local.get("draw:photo-link")).fileName,
        draw() {
            history.begin();
            const stroke = new Stroke();
            stroke.addPoint(new Point(50, 60));
            document.getCurrentPage().addStroke(stroke);
            history.commit();
        },
        async step(direction) {
            photos.requestStepPhoto(direction);
            await new Promise(setImmediate);
        }
    };
}

async function storeOtherDrawing(f, withIdenticalPhoto = false) {
    if (withIdenticalPhoto) {
        f.document.getCurrentPage().addImage(new DocumentImage("data:image/png;base64,1.png", 16, 16, 400, 400));
    }
    f.draw();
    await f.auto.saveIfNeeded();
    const stored = f.auto.getActiveDocument();
    f.document.clearCurrentPage();
    f.history.reset();
    f.auto.resetActiveDocument();
    return stored;
}

for (const ToolClass of [PartialEraserTool, EraserTool]) {
    for (const pointerType of ["touch", "pen", "mouse"]) {
        test(`${ToolClass.name} ${pointerType}: erasing writing on a linked photo preserves the intended photo and folder state`, async (t) => {
            const f = fixture(t);
            await f.photos.toggle();
            f.history.begin();
            const stroke = new Stroke();
            for (const x of [50, 100, 150, 200, 250]) stroke.addPoint(new Point(x, 100, 1));
            f.document.getCurrentPage().addStroke(stroke);
            f.history.commit();
            await f.auto.saveIfNeeded();
            const tool = new ToolClass(new DrawingContext({}, {}), f.document, { render() {} }, f.history);
            if (ToolClass === PartialEraserTool) {
                tool.setImageProtection((image) => f.photos.isLinkedHolder(image));
            }
            tool.setLineWidth(6);
            const event = { pointerId: 1, pointerType, offsetX: 150, offsetY: 100 };
            tool.onPointerDown(event);
            tool.onPointerUp(event);

            const preservePhoto = ToolClass === PartialEraserTool;
            const assertPhotoState = () => {
                assert.equal(f.document.getCurrentPage().getImages().length, preservePhoto ? 1 : 0);
                assert.equal(f.photos.isLinked(), preservePhoto);
                if (preservePhoto) {
                    assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
                    assert.equal(f.linkedName(), "1.png");
                } else {
                    assert.equal(f.local.has("draw:photo-link"), false);
                }
                assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
            };
            assertPhotoState();
            assert.equal(f.document.getCurrentPage().getStrokes().length, preservePhoto ? 2 : 0);
            assert.equal(f.auto.isDirty(), true);
            await f.auto.saveIfNeeded();
            const saved = f.records.get(f.auto.getActiveDocument().getId()).getCanvasState().getData();
            assert.equal(saved.images.length, preservePhoto ? 1 : 0);
            assert.equal(saved.strokes.length, preservePhoto ? 2 : 0);

            assert.equal(f.history.undo(), true);
            assert.equal(f.document.getCurrentPage().getImages().length, 1);
            assert.equal(f.document.getCurrentPage().getStrokes()[0].getPoints().length, 5);
            assert.equal(f.photos.isLinked(), preservePhoto, "undo changed the intended folder connection");
            assert.equal(f.history.redo(), true);
            assertPhotoState();
            if (preservePhoto) {
                await f.step(1);
                assert.equal(f.linkedName(), "2.png", "normal erasing disabled photo navigation");
            }
        });
    }
}

test("normal erasing protects only the linked holder when an identical ordinary photo overlaps it", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const holder = f.document.getCurrentPage().getImages()[0];
    f.document.getCurrentPage().addImage(new DocumentImage(
        holder.getDataUrl(), holder.getX(), holder.getY(), holder.getWidth(), holder.getHeight()
    ));
    const tool = new PartialEraserTool(new DrawingContext({}, {}), f.document, { render() {} }, f.history);
    tool.setImageProtection((image) => f.photos.isLinkedHolder(image));
    const event = { pointerId: 1, pointerType: "touch", offsetX: 150, offsetY: 100 };
    tool.onPointerDown(event);
    tool.onPointerUp(event);
    assert.deepEqual(f.document.getCurrentPage().getImages(), [holder]);
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.history.undo(), true);
    assert.equal(f.document.getCurrentPage().getImages().length, 2);
    assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
});

test("normal erasing can remove a photo after its folder is manually unlinked", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.photos.toggle();
    const tool = new PartialEraserTool(new DrawingContext({}, {}), f.document, { render() {} }, f.history);
    tool.setImageProtection((image) => f.photos.isLinkedHolder(image));
    const event = { pointerId: 1, pointerType: "touch", offsetX: 150, offsetY: 100 };
    tool.onPointerDown(event);
    tool.onPointerUp(event);
    assert.equal(f.document.getCurrentPage().getImages().length, 0);
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
    assert.equal(f.history.undo(), true);
    assert.equal(f.document.getCurrentPage().getImages().length, 1);
    assert.equal(f.photos.isLinked(), false);
});

for (const withIdenticalPhoto of [false, true]) {
    test(`opening another drawing ${withIdenticalPhoto ? "with an identical photo" : "without photos"} keeps the folder link without adopting its images`, async (t) => {
        const f = fixture(t);
        const stored = await storeOtherDrawing(f, withIdenticalPhoto);
        await f.photos.toggle();
        f.draw();
        const previousId = f.auto.getActiveDocument().getId();
        const link = f.local.get("draw:photo-link");
        const resetViews = [];
        f.history.addChangeListener((change) => {
            if (change === "reset") {
                resetViews.push({
                    id: f.auto.getActiveDocument().getId(),
                    images: f.document.getCurrentPage().getImages().length
                });
            }
        });

        await f.auto.openDrawing(stored);

        assert.equal(f.photos.isLinked(), true, "opening another drawing broke the folder link");
        assert.equal(f.local.get("draw:photo-link"), link);
        assert.equal(f.photos.canStepPhoto(-1), false);
        assert.equal(f.photos.canStepPhoto(1), false, "arrows belong to the drawing that holds the photo");
        assert.equal(f.history.canUndo(), false);
        assert.equal(f.auto.isDirty(), false);
        assert.deepEqual(resetViews, [{ id: stored.getId(), images: withIdenticalPhoto ? 1 : 0 }]);
        assert.equal(f.records.get(previousId).getCanvasState().getData().images[0].dataUrl, "data:image/png;base64,1.png");
        assert.equal(f.records.get(previousId).getCanvasState().getData().strokes.length, 1);
        const images = f.document.getCurrentPage().getImages();
        assert.equal(images.length, withIdenticalPhoto ? 1 : 0);
        assert.equal(images.some((image) => f.photos.isLinkedHolder(image)), false,
            "an identical photo in another record must not become the holder");
        await f.step(1);
        assert.equal(images.length, withIdenticalPhoto ? 1 : 0, "old photo navigation changed the opened drawing");
        assert.equal(f.linkedName(), "1.png");

        // Bu kayıtta yazılanlar fotoğrafı silmiş sayılmaz.
        f.draw();
        assert.equal(f.photos.isLinked(), true);
        f.history.undo();
        assert.equal(f.document.getCurrentPage().getImages().length, withIdenticalPhoto ? 1 : 0, "undo restored the holder into another drawing");
    });
}

test("returning to the linked drawing restores its holder, arrows and navigation", async (t) => {
    const f = fixture(t);
    const other = await storeOtherDrawing(f);
    await f.photos.toggle();
    f.draw();
    await f.auto.saveIfNeeded();
    const linked = f.records.get(f.auto.getActiveDocument().getId());
    await f.auto.openDrawing(other);
    await f.auto.openDrawing(linked);

    const holder = f.document.getCurrentPage().getImages()[0];
    assert.equal(f.photos.isLinkedHolder(holder), true);
    assert.equal(f.photos.canStepPhoto(1), true);
    await f.step(1);
    assert.equal(f.linkedName(), "2.png");
    assert.equal(f.document.getCurrentPage().getImages()[0].getDataUrl(), "data:image/png;base64,2.png");
    assert.equal(f.document.getCurrentPage().getStrokes().length, 1, "navigation must keep the writing");

    // Geri dönülen çizimde fotoğrafı silmek bağı yine koparır.
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false);
});

test("new drawing from another record continues with the photo after the linked one", async (t) => {
    const f = fixture(t);
    const other = await storeOtherDrawing(f);
    await f.photos.toggle();
    f.draw();
    await f.auto.openDrawing(other);

    const prepared = await f.photos.prepareNewDrawing();
    assert.equal(prepared.fileName, "2.png");
    await f.auto.newDrawing();
    assert.equal(f.photos.beginPreparedNewDrawing(), true);
    f.document.clearCurrentPage();
    f.history.reset();
    f.auto.resetActiveDocument();
    f.photos.placePreparedPhoto(prepared);

    const holder = f.document.getCurrentPage().getImages()[0];
    assert.equal(f.photos.isLinkedHolder(holder), true);
    assert.equal(f.linkedName(), "2.png");
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
});

test("deleting the active linked drawing keeps the folder link for the next drawing", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.auto.saveIfNeeded();
    f.document.clearCurrentPage();
    f.history.reset();
    f.auto.resetActiveDocument();
    assert.equal(f.photos.isLinked(), true);
    assert.equal((await f.photos.prepareNewDrawing()).fileName, "2.png");
});

for (const failure of ["save", "deserialize"]) {
    test(`failed ${failure} while opening another drawing preserves the current photo link and allows retry`, async (t) => {
        const f = fixture(t);
        t.mock.method(console, "error", () => {});
        const stored = await storeOtherDrawing(f);
        await f.photos.toggle();
        f.draw();
        const image = f.document.getCurrentPage().getImages()[0];
        const activeId = f.auto.getActiveDocument().getId();
        const link = f.local.get("draw:photo-link");
        const failingMethod = failure === "save"
            ? t.mock.method(f.storage, "save", async () => { throw new Error("Disk full"); })
            : t.mock.method(stored.getCanvasState(), "getData", () => ({}));

        await assert.rejects(f.auto.openDrawing(stored), /Disk full|bozuk/);

        assert.equal(f.auto.getActiveDocument().getId(), activeId);
        assert.equal(f.document.getCurrentPage().getImages()[0], image);
        assert.equal(f.document.getCurrentPage().getStrokes().length, 1);
        assert.equal(f.photos.isLinkedHolder(image), true);
        assert.equal(f.local.get("draw:photo-link"), link);
        assert.equal(f.history.canUndo(), true);
        failingMethod.mock.restore();
        await f.auto.openDrawing(stored);
        assert.equal(f.auto.getActiveDocument().getId(), stored.getId());
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), false);
    });
}

test("opening the already active drawing keeps its photo link and unsaved changes", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.auto.saveIfNeeded();
    const stored = f.auto.getActiveDocument();
    f.draw();
    const image = f.document.getCurrentPage().getImages()[0];
    await f.auto.openDrawing(stored);
    assert.equal(f.photos.isLinkedHolder(image), true);
    assert.equal(f.document.getCurrentPage().getStrokes().length, 1);
    assert.equal(f.history.canUndo(), true);
    assert.equal(f.auto.isDirty(), true);
});

for (const phase of ["listPhotos", "readPhoto"]) {
    for (const change of ["open drawing", "delete photo", "new drawing"]) {
        test(`a pending ${phase} navigation cannot change the page after ${change}`, async (t) => {
            const f = fixture(t);
            const stored = await storeOtherDrawing(f, true);
            await f.photos.toggle();
            f.draw();
            const holder = f.document.getCurrentPage().getImages()[0];
            const notice = t.mock.method(f.photos, "showInfo", async () => {});
            const original = window.drAWDesktop.photoFolder[phase];
            let release;
            const gate = new Promise((resolve) => { release = resolve; });
            t.mock.method(window.drAWDesktop.photoFolder, phase, async (...args) => {
                await gate;
                return original(...args);
            });
            const stepping = f.photos.stepPhoto(1);
            if (phase === "readPhoto") await new Promise(setImmediate);
            try {
                if (change === "open drawing") {
                    await f.auto.openDrawing(stored);
                } else if (change === "delete photo") {
                    f.history.begin();
                    f.document.getCurrentPage().removeImage(holder);
                    f.history.commit();
                } else {
                    await f.auto.newDrawing();
                    f.document.clearCurrentPage();
                    f.history.reset();
                    f.auto.resetActiveDocument();
                    f.photos.placePreparedPhoto(null);
                }
                const keepsLink = change === "open drawing";
                assert.equal(f.photos.isLinked(), keepsLink);
                const before = f.document.createSnapshot();
                const activeId = f.auto.getActiveDocument().getId();
                const dirty = f.auto.isDirty();
                release();
                await stepping;
                assert.equal(f.document.snapshotsMatch(before, f.document.createSnapshot()), true,
                    "a late photo result changed a different drawing");
                assert.equal(f.auto.getActiveDocument().getId(), activeId);
                assert.equal(f.auto.isDirty(), dirty);
                assert.equal(f.local.has("draw:photo-link"), keepsLink);
                if (keepsLink) assert.equal(f.linkedName(), "1.png", "a late result advanced the link");
                assert.equal(notice.mock.callCount(), 0, "an obsolete operation showed a misleading error");
            } finally {
                release();
                await stepping;
            }
        });
    }
}

test("undo during a pending photo read keeps navigation valid for the same drawing", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    f.draw();
    const original = window.drAWDesktop.photoFolder.readPhoto;
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async (...args) => {
        await gate;
        return original(...args);
    });
    const stepping = f.photos.stepPhoto(1);
    await new Promise(setImmediate);
    try {
        f.history.undo();
        release();
        await stepping;
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.linkedName(), "2.png");
        assert.equal(f.document.getCurrentPage().getImages().length, 1);
        assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
        assert.equal(f.document.getCurrentPage().getStrokes().length, 0);
        await f.auto.saveIfNeeded();
        assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    } finally {
        release();
        await stepping;
    }
});

test("an old navigation refresh cannot disable the arrows of a newly linked folder", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    t.mock.method(window.drAWDesktop.photoFolder, "listPhotos", (folder) => {
        return folder === "/photos" ? gate : Promise.resolve(["1.png", "2.png"]);
    });
    const refreshing = f.photos.refreshNavState();
    try {
        await f.photos.toggle();
        t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto", async () => ({
            folderPath: "/other-photos", fileName: "1.png"
        }));
        await f.photos.toggle();
        release([]);
        await refreshing;
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.photos.canStepPhoto(1), true);
        assert.equal(JSON.parse(f.local.get("draw:photo-link")).folderPath, "/other-photos");
    } finally {
        release([]);
        await refreshing;
    }
});

for (const phase of ["selectPhoto", "readPhoto"]) {
    for (const change of ["open drawing", "new drawing"]) {
        test(`a pending folder link ${phase} cannot attach to a different page after ${change}`, async (t) => {
            const f = fixture(t);
            const stored = await storeOtherDrawing(f);
            f.draw();
            const original = window.drAWDesktop.photoFolder[phase];
            let release;
            const gate = new Promise((resolve) => { release = resolve; });
            const access = t.mock.method(window.drAWDesktop.photoFolder, phase, async (...args) => {
                await gate;
                return original(...args);
            });
            const linking = f.photos.toggle();
            if (phase === "readPhoto") await new Promise(setImmediate);
            try {
                if (change === "open drawing") {
                    await f.auto.openDrawing(stored);
                } else {
                    await f.auto.newDrawing();
                    f.document.clearCurrentPage();
                    f.history.reset();
                    f.auto.resetActiveDocument();
                    f.photos.placePreparedPhoto(null);
                }
                const before = f.document.createSnapshot();
                const activeId = f.auto.getActiveDocument().getId();
                release();
                await linking;
                assert.equal(f.document.snapshotsMatch(before, f.document.createSnapshot()), true,
                    "a cancelled folder link inserted a photo into another drawing");
                assert.equal(f.auto.getActiveDocument().getId(), activeId);
                assert.equal(f.auto.isDirty(), false);
                assert.equal(f.photos.isLinked(), false);
                assert.equal(f.local.has("draw:photo-link"), false);
                access.mock.restore();
                await f.photos.toggle();
                assert.equal(f.photos.isLinked(), true, "cancelling the pending link blocked a later reconnect");
                assert.equal(f.document.getCurrentPage().getImages().length, 1);
            } finally {
                release();
                await linking;
            }
        });
    }
}

test("starting a manual folder picker cancels an older restore before the picker returns", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "1.png" }));
    let releaseRestore;
    const restoreGate = new Promise((resolve) => { releaseRestore = resolve; });
    const originalRead = window.drAWDesktop.photoFolder.readPhoto;
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async (folder, name) => {
        if (folder === "/photos") await restoreGate;
        return originalRead(folder, name);
    });
    const restoring = f.photos.restore();
    await new Promise(setImmediate);
    let releasePicker;
    const pickerGate = new Promise((resolve) => { releasePicker = resolve; });
    t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto", () => pickerGate);
    const linking = f.photos.toggle();
    try {
        releaseRestore();
        await restoring;
        assert.equal(f.document.getCurrentPage().getImages().length, 0, "old restore ran after manual linking started");
        releasePicker({ folderPath: "/other-photos", fileName: "1.png" });
        await linking;
        assert.deepEqual(JSON.parse(f.local.get("draw:photo-link")), {
            folderPath: "/other-photos", fileName: "1.png"
        });
        assert.equal(f.document.getCurrentPage().getImages().length, 1);
    } finally {
        releaseRestore();
        releasePicker(null);
        await Promise.all([restoring, linking]);
    }
});

for (const phase of ["listPhotos", "readPhoto"]) {
    test(`a pending restored folder ${phase} cannot replace a newly selected folder`, async (t) => {
        const f = fixture(t);
        f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "1.png" }));
        const original = window.drAWDesktop.photoFolder[phase];
        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        t.mock.method(window.drAWDesktop.photoFolder, phase, async (folder, ...args) => {
            if (folder === "/photos") await gate;
            return original(folder, ...args);
        });
        const restoring = f.photos.restore();
        if (phase === "readPhoto") await new Promise(setImmediate);
        try {
            t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto", async () => ({
                folderPath: "/other-photos", fileName: "1.png"
            }));
            await f.photos.toggle();
            release();
            await restoring;
            assert.deepEqual(JSON.parse(f.local.get("draw:photo-link")), {
                folderPath: "/other-photos", fileName: "1.png"
            });
            assert.equal(f.local.get("draw:photo-last-folder"), "/other-photos");
            assert.equal(f.document.getCurrentPage().getImages().length, 1);
            assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
        } finally {
            release();
            await restoring;
        }
    });
}

test("adding only a linked photo creates a dirty drawing and saves without an undo entry", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    assert.equal(f.auto.isDirty(), true);
    assert.notEqual(f.auto.getActiveDocument(), null);
    assert.equal(f.history.canUndo(), false);
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,1.png");
    assert.equal(f.auto.isDirty(), false);
});

test("changing the linked photo updates its saved content without changing undo history", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.auto.saveIfNeeded();
    await f.step(1);
    assert.equal(f.auto.isDirty(), true);
    assert.equal(f.history.canUndo(), false);
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    assert.equal(f.records.size, 1);
    assert.equal(f.auto.isDirty(), false);
});

test("restoring a folder link saves the automatically inserted photo", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "1.png" }));
    await f.photos.restore();
    assert.equal(f.auto.isDirty(), true);
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    assert.equal(f.history.canUndo(), false);
});

for (const phase of ["listPhotos", "readPhoto"]) {
    for (const failure of [false, true]) {
        test(`new drawing preparation cancels a late ${failure ? "failed" : "successful"} ${phase} after opening a record`, async (t) => {
            const f = fixture(t);
            const stored = await storeOtherDrawing(f, true);
            await f.photos.toggle();
            f.draw();
            const previousId = f.auto.getActiveDocument().getId();
            const notice = t.mock.method(f.photos, "showInfo", async () => {});
            const original = window.drAWDesktop.photoFolder[phase];
            let release;
            const gate = new Promise((resolve) => { release = resolve; });
            t.mock.method(window.drAWDesktop.photoFolder, phase, async (...args) => {
                await gate;
                return failure ? null : original(...args);
            });
            const preparing = f.photos.prepareNewDrawing();
            if (phase === "readPhoto") await new Promise(setImmediate);
            try {
                await f.auto.openDrawing(stored);
                assert.equal(f.photos.isLinked(), true, "opening a record broke the folder link");
                const opened = f.document.createSnapshot();
                release();
                assert.equal(await preparing, undefined, "obsolete preparation must cancel the new drawing");
                assert.equal(f.document.snapshotsMatch(opened, f.document.createSnapshot()), true);
                assert.equal(f.auto.getActiveDocument().getId(), stored.getId());
                assert.equal(f.auto.isDirty(), false);
                assert.equal(f.history.canUndo(), false);
                assert.equal(f.linkedName(), "1.png", "an obsolete preparation advanced the link");
                assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
                assert.equal(notice.mock.callCount(), 0, "obsolete preparation showed a misleading error");
                assert.equal(f.records.get(previousId).getCanvasState().getData().strokes.length, 1);
                assert.equal(f.records.get(previousId).getCanvasState().getData().images[0].dataUrl, "data:image/png;base64,1.png");
            } finally {
                release();
                await preparing;
            }
        });
    }
}

for (const mode of ["next photo", "last photo", "unlinked"]) {
    test(`new drawing cannot commit a stale ${mode} preparation after another record opens during save`, async (t) => {
        const f = fixture(t);
        const stored = await storeOtherDrawing(f, true);
        if (mode !== "unlinked") {
            await f.photos.toggle();
            if (mode === "last photo") {
                await f.step(1);
                await f.step(1);
            }
        }
        f.draw();
        const previousId = f.auto.getActiveDocument().getId();
        const prepared = await f.photos.prepareNewDrawing();
        assert.equal(prepared === null, mode !== "next photo");
        const write = f.storage.save.bind(f.storage);
        let release;
        const gate = new Promise((resolve) => { release = resolve; });
        let entered;
        const savingStarted = new Promise((resolve) => { entered = resolve; });
        t.mock.method(f.storage, "save", async (record) => {
            entered();
            await gate;
            await write(record);
        });
        const opening = f.auto.openDrawing(stored);
        await savingStarted;
        const savingNew = f.auto.newDrawing();
        try {
            assert.equal(f.auto.getActiveDocument().getId(), previousId);
            release();
            await opening;
            const opened = f.document.createSnapshot();
            await savingNew;
            assert.equal(f.photos.beginPreparedNewDrawing(), false, "stale preparation permitted clearing the opened drawing");
            assert.equal(f.document.snapshotsMatch(opened, f.document.createSnapshot()), true);
            assert.equal(f.auto.getActiveDocument().getId(), stored.getId());
            assert.equal(f.auto.isDirty(), false);
            assert.equal(f.history.canUndo(), false);
            assert.equal(f.photos.isLinked(), mode !== "unlinked", "opening a record must keep an existing link");
            assert.equal(f.local.has("draw:photo-link"), mode !== "unlinked");
            assert.equal(f.records.get(previousId).getCanvasState().getData().strokes.length, 1);
            if (mode !== "unlinked") assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
        } finally {
            release();
            await Promise.all([opening, savingNew]);
        }
    });
}

test("undo during successful new drawing preparation preserves the link and permits the transition", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    f.draw();
    const read = window.drAWDesktop.photoFolder.readPhoto;
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async (...args) => {
        await gate;
        return read(...args);
    });
    const preparing = f.photos.prepareNewDrawing();
    await new Promise(setImmediate);
    try {
        assert.equal(f.history.undo(), true);
        assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
        release();
        const prepared = await preparing;
        assert.equal(prepared.fileName, "2.png");
        await f.auto.newDrawing();
        assert.equal(f.photos.beginPreparedNewDrawing(), true);
        f.document.clearCurrentPage();
        f.history.reset();
        f.auto.resetActiveDocument();
        f.photos.placePreparedPhoto(prepared);
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.linkedName(), "2.png");
        assert.equal(f.history.canUndo(), false);
        await f.auto.saveIfNeeded();
        assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    } finally {
        release();
        await preparing;
    }
});

test("opening a record while the missing-photo notice is pending cancels the new drawing", async (t) => {
    const f = fixture(t);
    const stored = await storeOtherDrawing(f);
    await f.photos.toggle();
    t.mock.method(window.drAWDesktop.photoFolder, "listPhotos", async () => []);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    t.mock.method(f.photos, "showInfo", () => gate);
    const preparing = f.photos.prepareNewDrawing();
    await new Promise(setImmediate);
    try {
        assert.equal(f.photos.isLinked(), false);
        await f.auto.openDrawing(stored);
        const opened = f.document.createSnapshot();
        release();
        assert.equal(await preparing, undefined);
        assert.equal(f.photos.beginPreparedNewDrawing(), false);
        assert.equal(f.document.snapshotsMatch(opened, f.document.createSnapshot()), true);
        assert.equal(f.auto.getActiveDocument().getId(), stored.getId());
        assert.equal(f.auto.isDirty(), false);
    } finally {
        release();
        await preparing;
    }
});

test("new drawing saves its prepared photo after resetting the active record", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const nextPhoto = await f.photos.prepareNewDrawing();
    await f.auto.newDrawing();
    assert.equal(f.photos.beginPreparedNewDrawing(), true);
    f.document.clearCurrentPage();
    f.history.reset();
    f.auto.resetActiveDocument();
    f.photos.placePreparedPhoto(nextPhoto);
    assert.equal(f.auto.isDirty(), true);
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    assert.equal(f.records.size, 2);
    assert.equal(f.history.canUndo(), false);
});

test("a failed new drawing save does not advance the prepared photo", async (t) => {
    const f = fixture(t);
    t.mock.method(console, "error", () => {});
    await f.photos.toggle();
    await f.photos.prepareNewDrawing();
    assert.equal(f.linkedName(), "1.png", "preparing a photo must not advance the current link");
    t.mock.method(f.storage, "save", async () => { throw new Error("Disk full"); });
    await assert.rejects(f.auto.newDrawing(), /Disk full/);
    f.photos.cancelPreparedNewDrawing();
    assert.equal(f.linkedName(), "1.png");
    assert.equal(f.document.getCurrentPage().getImages()[0].getDataUrl(), "data:image/png;base64,1.png");
    assert.equal(f.auto.isDirty(), true);
    // Cancellation also restores normal detection when the holder is removed.
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false);
});

test("preparing a new drawing at the last photo keeps the link until transition succeeds", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.step(1);
    await f.step(1);
    const prepared = await f.photos.prepareNewDrawing();
    assert.equal(prepared, null);
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.linkedName(), "3.png");
    f.photos.cancelPreparedNewDrawing();
    assert.equal(f.photos.isLinked(), true);
    await f.photos.prepareNewDrawing();
    await f.auto.newDrawing();
    assert.equal(f.photos.beginPreparedNewDrawing(), true);
    f.document.clearCurrentPage();
    f.history.reset();
    f.auto.resetActiveDocument();
    f.photos.placePreparedPhoto(null);
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.auto.isDirty(), false);
});

test("a photo changed during an in-flight save is persisted by the follow-up write", async (t) => {
    const f = fixture(t);
    const write = f.storage.save.bind(f.storage);
    let started;
    const entered = new Promise((resolve) => { started = resolve; });
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    let writes = 0;
    t.mock.method(f.storage, "save", async (record) => {
        if (++writes === 1) {
            started();
            await gate;
        }
        await write(record);
    });
    await f.photos.toggle();
    const saving = f.auto.saveIfNeeded();
    await entered;
    await f.step(1);
    release();
    await saving;
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    assert.equal(writes, 2);
    assert.equal(f.auto.isDirty(), false);
});

test("reconnecting after manual unlink passes the last folder to the picker", async (t) => {
    const f = fixture(t);
    const picker = t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto");
    await f.photos.toggle();
    await f.photos.toggle();
    assert.equal(f.photos.isLinked(), false);
    await f.photos.toggle();
    assert.equal(picker.mock.calls[1].arguments[0], "/photos");
});

for (const failingMethods of [["getItem"], ["setItem"], ["getItem", "setItem"]]) {
    test(`reconnecting remembers this session's folder when ${failingMethods.join(" and ")} fails`, async (t) => {
        const f = fixture(t);
        f.local.set("draw:photo-last-folder", "/old-folder");
        for (const method of failingMethods) {
            t.mock.method(window.localStorage, method, () => { throw new Error("Storage unavailable"); });
        }
        const picker = t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto");
        await f.photos.toggle();
        await f.photos.toggle();
        await f.photos.toggle();
        assert.equal(picker.mock.calls[1].arguments[0], "/photos");
        assert.equal(f.photos.isLinked(), true);
    });
}

test("a newly selected folder wins over an older stored folder when writing fails", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.photos.toggle();
    t.mock.method(window.localStorage, "setItem", () => { throw new Error("Storage full"); });
    const picker = t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto", async () => ({
        folderPath: "/Dersler/Çizim Fotoğrafları", fileName: "1.png"
    }));
    await f.photos.toggle();
    await f.photos.toggle();
    await f.photos.toggle();
    assert.equal(picker.mock.calls[1].arguments[0], "/Dersler/Çizim Fotoğrafları");
    assert.equal(f.local.get("draw:photo-last-folder"), "/photos", "test must retain the older stored path");
});

test("a fresh photo manager reads the folder persisted by a previous instance", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.photos.toggle();
    const next = new LinkedPhotoManager(f.document, { render() {} }, () => f.auto.markDirty());
    const picker = t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto");
    await next.toggle();
    assert.equal(picker.mock.calls[0].arguments[0], "/photos");
});

test("automatic unlink and a cancelled picker keep the remembered folder", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false);
    const picker = t.mock.method(window.drAWDesktop.photoFolder, "selectPhoto", async () => null);
    await f.photos.toggle();
    await f.photos.toggle();
    assert.deepEqual(picker.mock.calls.map((call) => call.arguments[0]), ["/photos", "/photos"]);
    assert.equal(f.photos.isLinked(), false);
});

for (const failure of ["unavailable", "rejected"]) {
    for (const action of ["new drawing", "next photo"]) {
        test(`${action} preserves the folder link and can retry when listing is ${failure}`, async (t) => {
            const f = fixture(t);
            t.mock.method(console, "error", () => {});
            const notice = t.mock.method(f.photos, "showInfo", async () => {});
            await f.photos.toggle();
            const image = f.document.getCurrentPage().getImages()[0];
            const storedLink = f.local.get("draw:photo-link");
            const bridge = window.drAWDesktop.photoFolder;
            const listing = t.mock.method(bridge, "listPhotos", async () => {
                if (failure === "rejected") throw new Error("IPC unavailable");
                return null;
            });

            if (action === "new drawing") {
                assert.equal(await f.photos.prepareNewDrawing(), undefined, "failed preparation must cancel the transition");
            } else {
                await f.step(1);
            }
            assert.equal(f.photos.isLinked(), true);
            assert.equal(f.local.get("draw:photo-link"), storedLink);
            assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
            assert.equal(f.document.getCurrentPage().getImages()[0], image);
            assert.equal(f.photos.canStepPhoto(1), true, "retry arrow was disabled");
            assert.equal(notice.mock.callCount(), 1);

            listing.mock.restore();
            if (action === "new drawing") {
                const prepared = await f.photos.prepareNewDrawing();
                assert.equal(prepared.fileName, "2.png");
                f.photos.cancelPreparedNewDrawing();
            } else {
                await f.step(1);
                assert.equal(f.linkedName(), "2.png");
            }
            assert.equal(f.photos.isLinked(), true);
        });
    }
}

test("failed photo reading cancels preparation and restores holder validation", async (t) => {
    const f = fixture(t);
    t.mock.method(f.photos, "showInfo", async () => {});
    await f.photos.toggle();
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async () => null);
    assert.equal(await f.photos.prepareNewDrawing(), undefined);
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.linkedName(), "1.png");
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false, "failed preparation left validation suspended");
});

test("failed directory listing restores holder validation", async (t) => {
    const f = fixture(t);
    t.mock.method(f.photos, "showInfo", async () => {});
    await f.photos.toggle();
    t.mock.method(window.drAWDesktop.photoFolder, "listPhotos", async () => null);
    assert.equal(await f.photos.prepareNewDrawing(), undefined);
    assert.equal(f.photos.isLinked(), true);
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false, "failed preparation left validation suspended");
});

for (const method of ["listPhotos", "readPhoto"]) {
    test(`restore preserves the stored link after ${method} fails and can retry`, async (t) => {
        const f = fixture(t);
        const stored = JSON.stringify({ folderPath: "/photos", fileName: "1.png" });
        f.local.set("draw:photo-link", stored);
        const access = t.mock.method(window.drAWDesktop.photoFolder, method, async () => null);
        await f.photos.restore();
        assert.equal(f.local.get("draw:photo-link"), stored);
        assert.equal(f.document.getCurrentPage().getImages().length, 0);
        access.mock.restore();
        await f.photos.restore();
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.linkedName(), "2.png");
    });
}

test("successful empty listing still detects an actually missing linked photo", async (t) => {
    const f = fixture(t);
    t.mock.method(f.photos, "showInfo", async () => {});
    await f.photos.toggle();
    t.mock.method(window.drAWDesktop.photoFolder, "listPhotos", async () => []);
    assert.equal(await f.photos.prepareNewDrawing(), null);
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
});

test("undo and redo of strokes keep the linked photo and allow further navigation", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const original = f.document.getCurrentPage().getImages()[0];
    f.draw();
    for (let repeat = 0; repeat < 2; repeat++) {
        assert.equal(f.history.undo(), true);
        const restored = f.document.getCurrentPage().getImages()[0];
        assert.notEqual(restored, original, "history must still copy image geometry");
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.photos.isLinkedHolder(restored), true);
        assert.equal(f.photos.isLinkedHolder(original), false, "an obsolete instance is not on the page");
        assert.equal(f.document.getCurrentPage().getStrokes().length, 0);
        assert.equal(f.history.redo(), true);
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
        assert.equal(f.document.getCurrentPage().getStrokes().length, 1);
    }
    await f.step(1);
    assert.equal(f.linkedName(), "2.png");
    assert.equal(f.document.getCurrentPage().getImages().length, 1);
    assert.equal(f.document.getCurrentPage().getImages()[0].getDataUrl(), "data:image/png;base64,2.png");
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
});

test("undo during failed new drawing preparation keeps the current photo and folder link", async (t) => {
    const f = fixture(t);
    t.mock.method(f.photos, "showInfo", async () => {});
    await f.photos.toggle();
    f.draw();
    await f.step(1);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    t.mock.method(window.drAWDesktop.photoFolder, "listPhotos", () => gate);
    const preparing = f.photos.prepareNewDrawing();
    try {
        assert.equal(f.history.undo(), true);
        const current = f.document.getCurrentPage().getImages()[0];
        assert.equal(current.getDataUrl(), "data:image/png;base64,2.png");
        assert.equal(f.photos.isLinkedHolder(current), true);
    } finally {
        release(null);
        assert.equal(await preparing, undefined);
    }
    f.draw();
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.linkedName(), "2.png");
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
});

test("linked photo geometry remains undoable and navigation uses the restored geometry", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const image = f.document.getCurrentPage().getImages()[0];
    const geometry = () => {
        const current = f.document.getCurrentPage().getImages()[0];
        return [current.getX(), current.getY(), current.getWidth(), current.getHeight()];
    };
    const initial = geometry();
    f.history.begin();
    image.setGeometry(80, 90, 200, 200);
    f.history.commit();
    f.history.undo();
    assert.deepEqual(geometry(), initial);
    assert.equal(f.photos.isLinked(), true);
    f.history.redo();
    assert.deepEqual(geometry(), [80, 90, 200, 200]);
    assert.equal(f.photos.isLinked(), true);
    f.history.undo();
    await f.step(1);
    assert.equal(f.linkedName(), "2.png");
    assert.deepEqual(geometry(), initial);
    assert.equal(f.document.getCurrentPage().getImages().length, 1);
});

test("photo navigation stays outside undo history and the visible photo matches its file name", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    f.history.begin();
    f.document.getCurrentPage().getImages()[0].setGeometry(80, 90, 200, 200);
    f.history.commit();
    f.draw();
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async (_folder, name) => ({
        dataUrl: `data:image/png;base64,${name}`, width: 200, height: 100
    }));
    await f.step(1);
    for (const operation of ["undo", "redo", "undo"]) {
        assert.equal(f.history[operation](), true);
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.linkedName(), "2.png");
        const images = f.document.getCurrentPage().getImages();
        assert.equal(images.length, 1);
        assert.equal(images[0].getDataUrl(), "data:image/png;base64,2.png");
        assert.equal(images[0].getWidth() / images[0].getHeight(), 2);
        assert.equal(f.photos.isLinkedHolder(images[0]), true);
    }
    assert.equal(f.history.undo(), true, "the photo's earlier geometry must also remain undoable");
    const restored = f.document.getCurrentPage().getImages()[0];
    assert.deepEqual([restored.getX(), restored.getY(), restored.getWidth(), restored.getHeight()], [16, 32, 800, 400]);
    assert.equal(restored.getDataUrl(), "data:image/png;base64,2.png");
    assert.equal(f.photos.isLinked(), true);
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,2.png");
    assert.equal((await f.photos.prepareNewDrawing()).fileName, "3.png");
    f.photos.cancelPreparedNewDrawing();
});

test("undoing a stroke drawn before linking does not remove the newly linked photo", async (t) => {
    const f = fixture(t);
    f.draw();
    await f.photos.toggle();
    for (const operation of ["undo", "redo", "undo"]) {
        assert.equal(f.history[operation](), true);
        assert.equal(f.photos.isLinked(), true);
        assert.equal(f.document.getCurrentPage().getImages().length, 1);
        assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
    }
    assert.equal(f.document.getCurrentPage().getStrokes().length, 0);
});

test("history identifies the linked photo separately from an identical ordinary image", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const original = f.document.getCurrentPage().getImages()[0];
    f.document.getCurrentPage().addImage(new DocumentImage(
        original.getDataUrl(), original.getX(), original.getY(), original.getWidth(), original.getHeight()
    ));
    f.draw();
    f.history.undo();
    const images = f.document.getCurrentPage().getImages();
    assert.equal(images.length, 2);
    assert.equal(f.photos.isLinkedHolder(images[0]), true);
    assert.equal(f.photos.isLinkedHolder(images[1]), false);
});

test("deleting the linked photo disconnects even with an identical image; undo does not reconnect", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const original = f.document.getCurrentPage().getImages()[0];
    f.document.getCurrentPage().addImage(new DocumentImage(
        original.getDataUrl(), original.getX(), original.getY(), original.getWidth(), original.getHeight()
    ));
    f.history.begin();
    f.document.getCurrentPage().removeImage(original);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false);
    f.history.undo();
    assert.equal(f.document.getCurrentPage().getImages().length, 2);
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.document.getCurrentPage().getImages().some((image) => f.photos.isLinkedHolder(image)), false);
    f.history.redo();
    assert.equal(f.document.getCurrentPage().getImages().length, 1);
    assert.equal(f.photos.isLinked(), false);
});

test("undo cannot reactivate a manually disconnected photo link", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    f.draw();
    await f.photos.toggle();
    f.history.undo();
    assert.equal(f.photos.isLinked(), false);
    f.history.redo();
    assert.equal(f.photos.isLinked(), false);
});

function photoSizes(t, sizes) {
    t.mock.method(window.drAWDesktop.photoFolder, "readPhoto", async (_folder, name) => ({
        dataUrl: `data:image/png;base64,${name}`, ...sizes[name]
    }));
}

// Çerçevenin boyu sabit kalır (kullanıcı isteği 2026-12-13): Önceki/Sonraki düğmeleri her fotoğrafta aynı yerde
// dursun. Ekrandan geniş fotoğrafta çerçeve ekran genişliğindedir, fotoğraf içine oranı korunarak sığdırılır.
const containRect = (image, width, height) => image.drawRect(width, height);

test("a linked photo wider than the screen keeps the frame height and is fitted inside it", async (t) => {
    const f = fixture(t);
    photoSizes(t, { "1.png": { width: 4000, height: 500 }, "2.png": { width: 100, height: 100 } });
    await f.photos.toggle();
    const holder = f.document.getCurrentPage().getImages()[0];
    // Ekran 1280x800: çerçeve ekranın yarısı boyunda (400), üstten 32px aşağıda; en fazla 1208px geniş (solda 16px,
    // sağda Çizimler panelinin oku 40px + 16px boşluk).
    assert.equal(holder.getFit(), "contain");
    assert.equal(holder.getX(), 16);
    assert.equal(holder.getY(), 32);
    assert.equal(holder.getWidth(), 1208);
    assert.equal(holder.getHeight(), 400);
    assert.equal(holder.getX() + holder.getWidth(), 1280 - 40 - 16);
    // Fotoğraf çerçevenin ortasında, oranı 8:1: 1208x151.
    assert.deepEqual(containRect(holder, 4000, 500), { x: 16, y: 32 + (400 - 151) / 2, width: 1208, height: 151 });
    await f.step(1);
    const next = f.document.getCurrentPage().getImages()[0];
    assert.equal(next.getHeight(), 400, "the frame height changed");
    assert.equal(next.getWidth(), 400);
    assert.equal(next.getY(), holder.getY(), "the frame moved");
});

test("navigating to a panorama keeps the frame height and the screen width", async (t) => {
    const f = fixture(t);
    photoSizes(t, { "1.png": { width: 100, height: 100 }, "2.png": { width: 6000, height: 1000 } });
    await f.photos.toggle();
    await f.step(1);
    const holder = f.document.getCurrentPage().getImages()[0];
    assert.equal(holder.getWidth(), 1208);
    assert.equal(holder.getHeight(), 400);
    assert.ok(Math.abs(containRect(holder, 6000, 1000).height - 1208 / 6) < 1e-9);
});

test("a photo the user resized keeps the user's height for the next photos, within the screen width", async (t) => {
    const f = fixture(t);
    photoSizes(t, { "1.png": { width: 100, height: 100 }, "2.png": { width: 200, height: 100 }, "3.png": { width: 4000, height: 500 } });
    await f.photos.toggle();
    const first = f.document.getCurrentPage().getImages()[0];
    first.setGeometry(first.getX(), first.getY(), 300, 300);
    await f.step(1);
    const second = f.document.getCurrentPage().getImages()[0];
    assert.equal(second.getHeight(), 300, "the user's height was lost");
    assert.equal(second.getWidth(), 600);
    await f.step(1);
    const third = f.document.getCurrentPage().getImages()[0];
    assert.equal(third.getWidth(), 1208);
    assert.equal(third.getHeight(), 300);
    assert.equal(containRect(third, 4000, 500).height, 151);
});

// Kenardan kırpma (kullanıcı kararı 2026-12-21): sonraki fotoğraf tam gelir ve kırpılmamış çerçeve boyunu alır; önceki bir
// fotoğrafa dönünce kırpması geri gelir (uygulama açık kaldıkça, dosya adına göre).
test("a cropped linked photo: the next one arrives uncropped with the frame height, going back restores the crop", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const first = f.document.getCurrentPage().getImages()[0];
    const frame = [first.getX(), first.getY(), first.getWidth(), first.getHeight()];
    first.setCrop({ top: 0, right: 0, bottom: 0.4, left: 0.1 });

    await f.step(1);
    const second = f.document.getCurrentPage().getImages()[0];
    assert.equal(f.linkedName(), "2.png");
    assert.equal(second.isCropped(), false, "a new photo must arrive whole");
    assert.deepEqual([second.getX(), second.getY(), second.getWidth(), second.getHeight()], frame,
        "the next photo must take the uncropped frame, not the visible part");
    assert.equal(second.getFit(), "contain");

    await f.step(-1);
    const back = f.document.getCurrentPage().getImages()[0];
    assert.equal(f.linkedName(), "1.png");
    assert.deepEqual(back.getCrop(), { top: 0, right: 0, bottom: 0.4, left: 0.1 });

    back.setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
    await f.step(1);
    await f.step(-1);
    assert.equal(f.document.getCurrentPage().getImages()[0].isCropped(), false, "an uncropped photo stays uncropped");
});

test("the crop of a linked photo survives undo of its geometry and is saved with the drawing", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    const image = f.document.getCurrentPage().getImages()[0];
    f.history.begin();
    image.setCrop({ top: 0.25, right: 0, bottom: 0, left: 0 });
    f.history.commit();
    f.history.begin();
    image.setGeometry(40, 50, 200, 200);
    f.history.commit();
    f.history.undo();
    const restored = f.document.getCurrentPage().getImages()[0];
    assert.equal(restored.getCrop().top, 0.25);
    assert.equal(f.photos.isLinkedHolder(restored), true);

    await f.auto.saveIfNeeded();
    const stored = f.records.get(f.auto.getActiveDocument().getId()).getCanvasState().getData().images[0];
    assert.deepEqual(stored.crop, { top: 0.25, right: 0, bottom: 0, left: 0 });
    assert.equal(stored.fit, "contain");
});

// Bağ kopunca sağ üstte soluk kalan ada dokunmak son fotoğrafı yeniden açar (kullanıcı isteği 2026-12-21): şimdiki
// çizim boşsa ona, doluysa Yeni Çizim gibi kaydedilip açılan yeni çizime; dosya yerinde değilse yalnız uyarır.

async function unlinkAtLastPhoto(f) {
    await f.photos.toggle();
    await f.step(1);
    await f.step(1);
    assert.equal(f.linkedName(), "3.png");
    await f.photos.toggle();
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.status.textContent, "\\photos\\3.png (bağ yok)");
}

function newDrawingRunner(f) {
    const runs = [];
    f.photos.setNewDrawingRunner(async () => {
        runs.push("run");
        const prepared = await f.photos.prepareNewDrawing();
        if (prepared === undefined) return;
        await f.auto.newDrawing();
        if (!f.photos.beginPreparedNewDrawing()) return;
        f.document.clearCurrentPage();
        f.history.reset();
        f.auto.resetActiveDocument();
        f.photos.placePreparedPhoto(prepared);
    });
    return runs;
}

test("tapping the faded label of a broken link reopens the last photo in an empty drawing", async (t) => {
    const f = fixture(t);
    const runs = newDrawingRunner(f);
    await unlinkAtLastPhoto(f);
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();
    assert.equal(f.status.classList.contains("link-status--reopen"), true, "the label is tappable");

    f.status.dispatch("click");
    await new Promise(setImmediate);
    await new Promise(setImmediate);

    assert.deepEqual(runs, [], "an empty drawing is reused, no new drawing");
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.linkedName(), "3.png");
    const images = f.document.getCurrentPage().getImages();
    assert.equal(images.length, 1);
    assert.equal(images[0].getDataUrl(), "data:image/png;base64,3.png");
    assert.equal(f.photos.isLinkedHolder(images[0]), true);
    assert.equal(f.photos.canStepPhoto(-1), true, "previous/next work again");
    assert.equal(f.status.textContent, "\\photos\\3.png");
    assert.equal(f.status.classList.contains("link-status--reopen"), false);
    assert.equal(f.local.has("draw:photo-last-name"), false);
    await f.step(-1);
    assert.equal(f.linkedName(), "2.png");
});

test("reopening the last photo from a drawing with content saves it and opens a new drawing", async (t) => {
    const f = fixture(t);
    const runs = newDrawingRunner(f);
    await unlinkAtLastPhoto(f);
    f.draw();
    await f.auto.saveIfNeeded();
    const previousId = f.auto.getActiveDocument().getId();

    await f.photos.reopenLastPhoto();

    assert.deepEqual(runs, ["run"]);
    assert.notEqual(f.auto.getActiveDocument()?.getId(), previousId, "a new drawing is active");
    const saved = f.records.get(previousId).getCanvasState().getData();
    assert.equal(saved.strokes.length, 1, "the previous drawing keeps its writing");
    assert.equal(saved.images.length, 1, "and the unlinked photo");
    const page = f.document.getCurrentPage();
    assert.equal(page.getStrokes().length, 0);
    assert.equal(page.getImages().length, 1);
    assert.equal(f.photos.isLinkedHolder(page.getImages()[0]), true);
    assert.equal(page.getImages()[0].getDataUrl(), "data:image/png;base64,3.png");
    assert.equal(f.linkedName(), "3.png");
    assert.equal(f.local.get("draw:photo-last-folder"), "/photos");
    await f.auto.saveIfNeeded();
    assert.equal(f.storedPhoto(), "data:image/png;base64,3.png");
});

test("a second tap while the new drawing is being saved does not cancel the reopening", async (t) => {
    const f = fixture(t);
    const runs = newDrawingRunner(f);
    await unlinkAtLastPhoto(f);
    f.draw();

    const first = f.photos.reopenLastPhoto();
    const second = f.photos.reopenLastPhoto();
    await Promise.all([first, second]);

    assert.deepEqual(runs, ["run"]);
    assert.equal(f.photos.isLinked(), true);
    assert.equal(f.document.getCurrentPage().getImages().length, 1);
    assert.equal(f.photos.isLinkedHolder(f.document.getCurrentPage().getImages()[0]), true);
});

test("a missing last photo only shows a notice and changes nothing", async (t) => {
    const f = fixture(t);
    const runs = newDrawingRunner(f);
    await unlinkAtLastPhoto(f);
    f.draw();
    global.window.drAWDesktop.photoFolder.readPhoto = async () => null;
    const notices = [];
    t.mock.method(f.photos, "showInfo", async (title) => { notices.push(title); });
    const before = f.document.getCurrentPage().getImages().length;

    await f.photos.reopenLastPhoto();

    assert.deepEqual(notices, ["Fotoğraf Bulunamadı"]);
    assert.deepEqual(runs, [], "no new drawing");
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.document.getCurrentPage().getImages().length, before);
    assert.equal(f.status.textContent, "\\photos\\3.png (bağ yok)");
    assert.equal(f.status.classList.contains("link-status--reopen"), true);
});

test("a label stored before this version is reopened through the last linked folder", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-last-folder", "/photos");
    f.local.set("draw:photo-last-name", "\\photos\\2.png");
    const photos = new LinkedPhotoManager(f.document, { render() {} }, () => f.auto.markDirty());
    photos.setHistoryManager(f.history);
    photos.attachButton({ addEventListener() {}, setAttribute() {}, hidden: false });

    await photos.reopenLastPhoto();
    assert.equal(photos.isLinked(), true);
    assert.equal(JSON.parse(f.local.get("draw:photo-link")).fileName, "2.png");

    // Etiket başka bir klasörün fotoğrafını gösteriyorsa yol bilinmez: dokunulamaz, hiçbir şey açılmaz.
    const g = fixture(t);
    g.local.set("draw:photo-last-folder", "/photos");
    g.local.set("draw:photo-last-name", "\\başka\\2.png");
    const other = new LinkedPhotoManager(g.document, { render() {} }, () => g.auto.markDirty());
    other.attachButton({ addEventListener() {}, setAttribute() {}, hidden: false });
    await other.reopenLastPhoto();
    assert.equal(other.isLinked(), false);
    assert.equal(g.document.getCurrentPage().getImages().length, 0);
});

test("a photo cropped before the link broke comes back with its crop in the same session", async (t) => {
    const f = fixture(t);
    newDrawingRunner(f);
    await f.photos.toggle();
    await f.step(1);
    await f.step(1);
    f.document.getCurrentPage().getImages()[0].setCrop({ top: 0, right: 0, bottom: 0.25, left: 0 });
    await f.photos.toggle();
    f.history.begin();
    f.document.getCurrentPage().removeImage(f.document.getCurrentPage().getImages()[0]);
    f.history.commit();

    await f.photos.reopenLastPhoto();
    const [image] = f.document.getCurrentPage().getImages();
    assert.equal(image.getDataUrl(), "data:image/png;base64,3.png");
    assert.deepEqual(image.getCrop(), { top: 0, right: 0, bottom: 0.25, left: 0 });
});

test("at start-up a link closed at the last photo is not restored; its name stays faded and tappable", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "3.png" }));
    await f.photos.restore();
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.document.getCurrentPage().getImages().length, 0);
    assert.equal(f.local.has("draw:photo-link"), false);
    assert.equal(f.status.textContent, "\\photos\\3.png (bağ yok)");
    assert.equal(f.status.classList.contains("link-status--reopen"), true);
});

test("at start-up a link whose photo is gone keeps only the faded name", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "silinen.png" }));
    await f.photos.restore();
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.document.getCurrentPage().getImages().length, 0);
    assert.equal(f.status.textContent, "\\photos\\silinen.png (bağ yok)");
});

test("restoring the link never puts the photo over a page that already has content", async (t) => {
    const f = fixture(t);
    f.local.set("draw:photo-link", JSON.stringify({ folderPath: "/photos", fileName: "1.png" }));
    f.draw();
    await f.photos.restore();
    assert.equal(f.photos.isLinked(), false);
    assert.equal(f.document.getCurrentPage().getImages().length, 0);
    assert.equal(f.linkedName(), "1.png", "the stored link is kept for a later start");
});

test("the link button's tooltip names the linked folder", async (t) => {
    const f = fixture(t);
    const attributes = {};
    const button = {
        hidden: false, innerHTML: "", title: "",
        addEventListener() {},
        setAttribute: (name, value) => { attributes[name] = value; }
    };
    f.photos.attachButton(button);
    assert.equal(button.title, "Klasör Bağla");
    window.drAWDesktop.photoFolder.selectPhoto = async () => ({ folderPath: "/home/ogretmen/Dönüşümler", fileName: "1.png" });
    await f.photos.toggle();
    assert.equal(button.title, "Klasör Bağını Kopar (Dönüşümler)");
    assert.equal(attributes["aria-label"], "Klasör bağını kopar");
    await f.photos.toggle();
    assert.equal(button.title, "Klasör Bağla");
    assert.equal(attributes["aria-label"], "Klasör bağla");
});

test("deleting the linked photo shows a short notice; a manual unlink does not", async (t) => {
    const f = fixture(t);
    await f.photos.toggle();
    await f.photos.toggle();
    assert.equal(f.notice(), undefined, "manual unlink shows no notice");

    await f.photos.toggle();
    const holder = f.document.getCurrentPage().getImages().find((image) => f.photos.isLinkedHolder(image));
    f.history.begin();
    f.document.getCurrentPage().removeImage(holder);
    f.history.commit();
    assert.equal(f.photos.isLinked(), false);
    const notice = f.notice();
    assert.equal(notice.textContent, "Fotoğraf silindiği için klasör bağı koptu.");
    assert.equal(notice.hidden, false);
    assert.equal(notice.classList.contains("link-notice--visible"), true);
    notice.dispatch("animationend");
    assert.equal(notice.hidden, true);
    assert.equal(notice.classList.contains("link-notice--visible"), false);
});
