const assert = require("node:assert/strict");
const { mkdtemp, readdir, readFile, rm, writeFile, mkdir } = require("node:fs/promises");
const { readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

// Kayıt dosyaları .drw (ailenin kuralı, 2026-12-13); 0.0.10 ve öncesinin .draw.json kayıtları okunur ve
// bir sonraki kaydedilişte .drw'ye geçer.

function load(file, dependencies) {
    const source = readFileSync(path.join(__dirname, "../electron/storage", file), "utf8")
        .replaceAll("import.meta.url", JSON.stringify(__filename));
    const code = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
    }).outputText;
    const module = { exports: {} };
    new Function("require", "module", "exports", code)((id) => dependencies[id] ?? require(id), module, module.exports);
    return module.exports;
}

async function service() {
    const userData = await mkdtemp(path.join(tmpdir(), "draw-files-"));
    const storageError = load("StorageError.ts", {});
    const { ElectronStorageService } = load("ElectronStorageService.ts", {
        "node:module": { createRequire: () => () => ({ app: { getPath: () => userData } }) },
        "./StorageError.ts": storageError
    });
    return { storage: new ElectronStorageService(), userData };
}

const record = (id, displayName = "Çizim") => ({
    version: 1, id, displayName, createdAt: "2026-12-13T10:00:00.000Z", updatedAt: "2026-12-13T10:00:00.000Z",
    thumbnail: null, canvasState: { strokes: [] }, metadata: {}
});

test("yeni kayıt .drw uzantısıyla yazılır, okunur ve silinir", async () => {
    const { storage, userData } = await service();
    try {
        await storage.save(record("a1"));
        assert.deepEqual(await readdir(path.join(userData, "drawings")), ["a1.drw"]);
        assert.equal((await storage.load("a1")).displayName, "Çizim");
        assert.deepEqual((await storage.list()).map((item) => item.id), ["a1"]);
        await storage.delete("a1");
        assert.deepEqual(await readdir(path.join(userData, "drawings")), []);
    } finally { await rm(userData, { recursive: true, force: true }); }
});

test("eski .draw.json kaydı listelenir, açılır; kaydedilince .drw'ye geçer, eski dosya kalmaz", async () => {
    const { storage, userData } = await service();
    try {
        const drawings = path.join(userData, "drawings");
        await mkdir(drawings, { recursive: true });
        await writeFile(path.join(drawings, "eski.draw.json"), JSON.stringify(record("eski", "Eski ders")));
        assert.deepEqual((await storage.list()).map((item) => item.displayName), ["Eski ders"]);
        await storage.rename("eski", "Yeni ad");
        assert.deepEqual(await readdir(drawings), ["eski.drw"]);
        assert.equal(JSON.parse(await readFile(path.join(drawings, "eski.drw"), "utf8")).displayName, "Yeni ad");
    } finally { await rm(userData, { recursive: true, force: true }); }
});

test("aynı kaydın iki adı varsa bir kez listelenir ve .drw okunur; silme ikisini de kaldırır", async () => {
    const { storage, userData } = await service();
    try {
        const drawings = path.join(userData, "drawings");
        await mkdir(drawings, { recursive: true });
        await writeFile(path.join(drawings, "k.draw.json"), JSON.stringify(record("k", "Eski")));
        await writeFile(path.join(drawings, "k.drw"), JSON.stringify(record("k", "Yeni")));
        const listed = await storage.list();
        assert.deepEqual(listed.map((item) => item.displayName), ["Yeni"]);
        await storage.delete("k");
        assert.deepEqual(await readdir(drawings), []);
    } finally { await rm(userData, { recursive: true, force: true }); }
});
