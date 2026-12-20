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
const { DocumentStateSerializer } = require("../src/autosave/DocumentStateSerializer.ts");
const { drawDocumentImage } = require("../src/renderers/drawDocumentImage.ts");
if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

// Resmi kenarlardan kırpma (kullanıcı isteği 2026-12-21): model, kayıt ve çizim.

test("the visible part is the frame minus the crop; hit tests use only the visible part", () => {
    const image = new DocumentImage("data:x", 100, 100, 400, 200);
    image.setCrop({ top: 0.1, right: 0.25, bottom: 0.5, left: 0 });
    assert.deepEqual(image.getVisibleRect(), { x: 100, y: 120, width: 300, height: 80 });
    assert.equal(image.hitTest(150, 150), true);
    assert.equal(image.hitTest(150, 250), false, "the hidden bottom is not hit");
    assert.equal(image.hitTest(450, 150), false, "the hidden right side is not hit");
    image.setGeometry(0, 0, 800, 400);
    assert.deepEqual(image.getVisibleRect(), { x: 0, y: 40, width: 600, height: 160 }, "the crop scales with the frame");
});

test("crop values are clamped and opposite sides can never hide the whole image", () => {
    const image = new DocumentImage("data:x", 0, 0, 100, 100);
    image.setCrop({ top: -1, right: 2, bottom: Number.NaN, left: 0.5 });
    const crop = image.getCrop();
    assert.equal(crop.top, 0);
    assert.equal(crop.bottom, 0);
    assert.ok(crop.left + crop.right < 1);
    assert.ok(image.getVisibleRect().width > 0);
});

test("crop is saved only for cropped images and old drawings load uncropped", () => {
    const serializer = new DocumentStateSerializer();
    const document = new Document();
    const cropped = new DocumentImage("data:a", 1, 2, 300, 200, undefined, "contain");
    cropped.setCrop({ top: 0, right: 0, bottom: 0.3, left: 0 });
    document.getCurrentPage().addImage(cropped);
    document.getCurrentPage().addImage(new DocumentImage("data:b", 5, 6, 70, 80));
    const data = serializer.serialize(document.createSnapshot());
    assert.deepEqual(data.images[0].crop, { top: 0, right: 0, bottom: 0.3, left: 0 });
    assert.equal("crop" in data.images[1], false, "an uncropped image keeps the old format");

    const loaded = serializer.deserialize(JSON.parse(JSON.stringify(data)));
    assert.deepEqual(loaded.images[0].getCrop(), { top: 0, right: 0, bottom: 0.3, left: 0 });
    assert.equal(loaded.images[0].getFit(), "contain");
    assert.equal(loaded.images[1].isCropped(), false);

    delete data.images[0].crop;
    assert.equal(serializer.deserialize(data).images[0].isCropped(), false);
    data.images[0].crop = { top: "x", bottom: 0.2 };
    assert.deepEqual(serializer.deserialize(data).images[0].getCrop(), { top: 0, right: 0, bottom: 0.2, left: 0 });
});

test("history snapshots copy the crop and notice crop changes", () => {
    const document = new Document();
    const image = new DocumentImage("data:a", 0, 0, 100, 100);
    document.getCurrentPage().addImage(image);
    const before = document.createSnapshot();
    image.setCrop({ top: 0, right: 0, bottom: 0.5, left: 0 });
    const after = document.createSnapshot();
    assert.equal(document.snapshotsMatch(before, after), false);
    image.setCrop({ top: 0, right: 0, bottom: 0, left: 0 });
    assert.equal(after.images[0].getCrop().bottom, 0.5, "the snapshot keeps its own copy");
});

function recordingContext() {
    const calls = [];
    const context = { globalAlpha: 1 };
    for (const name of ["save", "restore", "beginPath", "rect", "clip", "drawImage"]) {
        context[name] = (...args) => calls.push([name, context.globalAlpha, ...args.filter((value) => typeof value === "number")]);
    }
    const stack = [];
    context.save = () => { stack.push(context.globalAlpha); calls.push(["save"]); };
    context.restore = () => { context.globalAlpha = stack.pop(); calls.push(["restore"]); };
    return { context, calls };
}

test("a cropped image is drawn whole but clipped to its visible part; the hidden part is faded while cropping", () => {
    const element = { naturalWidth: 200, naturalHeight: 100 };
    const image = new DocumentImage("data:a", 0, 0, 400, 400, undefined, "contain");

    let { context, calls } = recordingContext();
    drawDocumentImage(context, element, image);
    assert.deepEqual(calls, [["drawImage", 1, 0, 100, 400, 200]], "an uncropped image is drawn as before");

    image.setCrop({ top: 0, right: 0, bottom: 0.5, left: 0 });
    ({ context, calls } = recordingContext());
    drawDocumentImage(context, element, image);
    assert.deepEqual(calls.filter(([name]) => name === "rect" || name === "drawImage"),
        [["rect", 1, 0, 0, 400, 200], ["drawImage", 1, 0, 100, 400, 200]],
        "the photo keeps its size and position; only the visible part is shown");
    assert.equal(calls.some(([name]) => name === "clip"), true);

    ({ context, calls } = recordingContext());
    drawDocumentImage(context, element, image, true);
    const draws = calls.filter(([name]) => name === "drawImage");
    assert.equal(draws.length, 2);
    assert.ok(draws[0][1] < 0.5, "the hidden part is faded");
    assert.equal(draws[1][1], 1);
    assert.equal(context.globalAlpha, 1);
});
