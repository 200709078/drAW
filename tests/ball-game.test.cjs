// Çizgiyle Top (2026-12-26): fizik, mürekkep, yasak alanlar ve 12 bölümün çözülebilirliği.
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

const { BallWorld, extendLine, lineLength, insideRect, MIN_POINT_GAP } = require("../src/games/ballgame/physics.ts");
const { LEVELS } = require("../src/games/ballgame/levels.ts");

if (previousTsLoader === undefined) delete require.extensions[".ts"];
else require.extensions[".ts"] = previousTsLoader;

// Her bölüm için bir örnek çözüm (oyuncunun çizeceği gibi kırık çizgiler).
const SOLUTIONS = [
    [[[140, 260], [760, 880]]],
    [[[860, 260], [240, 880]]],
    [[[470, 250], [600, 330]]],
    [[[140, 230], [480, 330]]],
    [[[110, 240], [880, 320]], [[960, 340], [860, 860]]],
    [[[100, 260], [700, 400]], [[940, 480], [240, 860]]],
    [[[540, 250], [200, 480]], [[80, 520], [120, 760], [340, 800]]],
    [[[920, 240], [620, 680], [560, 695], [420, 695], [350, 660]]],
    [[[110, 260], [600, 680]]],
    [[[900, 260], [620, 650], [380, 800], [220, 870]]],
    [[[80, 250], [520, 450]]],
    [[[900, 250], [660, 630], [330, 670], [240, 720]], [[90, 600], [110, 860]]]
];

/** Parmağın çizdiği gibi: sık noktalarla, `extendLine` kurallarıyla (mürekkep, yasak alan). */
function drawLines(level, solution) {
    const lines = [];
    let inkLeft = level.ink;

    for (const polyline of solution) {
        const line = [];

        for (let index = 0; index < polyline.length; index++) {
            const [x, y] = polyline[index];
            const [px, py] = index === 0 ? polyline[0] : polyline[index - 1];
            const steps = index === 0 ? 1 : Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 3));

            for (let step = 1; step <= steps; step++) {
                const point = { x: px + (x - px) * step / steps, y: py + (y - py) * step / steps };
                const result = extendLine(line, point, inkLeft - lineLength(line), level.zones ?? []);
                assert.equal(result.done, false, `${level.name}: the sample line must fit the ink and avoid zones`);
            }
        }

        inkLeft -= lineLength(line);
        lines.push(line);
    }

    return lines;
}

test("there are 12 levels, each with a cup, three stars and an ink limit", () => {
    assert.equal(LEVELS.length, 12);
    assert.equal(new Set(LEVELS.map((level) => level.name)).size, 12);

    for (const level of LEVELS) {
        assert.equal(level.stars.length, 3, level.name);
        assert.ok(level.ink > 0, level.name);
        assert.ok(level.cup.width > 40, `${level.name}: the ball (36) fits in the cup`);
    }
});

for (const [index, level] of LEVELS.entries()) {
    test(`level ${index + 1} (${level.name}) is lost without lines and won with the sample solution, all stars, within the ink`, () => {
        assert.equal(new BallWorld(level, []).run(), "lost");
        const lines = drawLines(level, SOLUTIONS[index]);
        const used = lines.reduce((sum, line) => sum + lineLength(line), 0);
        assert.ok(used <= level.ink, `${level.name}: ${Math.round(used)} > ${level.ink}`);
        assert.ok(lines.every((line) => line.every((point) => !(level.zones ?? []).some((zone) => insideRect(point, zone)))));
        const world = new BallWorld(level, lines);
        assert.equal(world.run(), "won");
        assert.equal(world.starCount(), 3);
    });
}

test("the simulation is deterministic: the same lines give the same path", () => {
    const level = LEVELS[5];
    const first = new BallWorld(level, drawLines(level, SOLUTIONS[5]));
    const second = new BallWorld(level, drawLines(level, SOLUTIONS[5]));
    first.run();
    second.run();
    assert.equal(first.time, second.time);
    assert.deepEqual(first.position, second.position);
});

test("a straight line drawn with many points rolls the ball like the same line with two points", () => {
    const level = LEVELS[2];
    const two = new BallWorld(level, [[{ x: 470, y: 250 }, { x: 600, y: 330 }]]);
    const dense = [];
    for (let step = 0; step <= 50; step++) dense.push({ x: 470 + 130 * step / 50, y: 250 + 80 * step / 50 });
    const many = new BallWorld(level, [dense]);
    assert.equal(two.run(), many.run());
    assert.ok(Math.abs(two.time - many.time) < 0.05);
    assert.ok(Math.hypot(two.position.x - many.position.x, two.position.y - many.position.y) < 5);
});

test("a line stops where the ink runs out and where it enters a no-draw zone; close points are skipped", () => {
    const line = [];
    extendLine(line, { x: 0, y: 0 }, 100, []);
    assert.deepEqual(extendLine(line, { x: MIN_POINT_GAP / 2, y: 0 }, 100, []), { used: 0, done: false });
    assert.equal(line.length, 1, "points closer than the gap are skipped");
    assert.deepEqual(extendLine(line, { x: 60, y: 0 }, 100, []), { used: 60, done: false });
    const end = extendLine(line, { x: 160, y: 0 }, 40, []);
    assert.deepEqual(end, { used: 40, done: true });
    assert.deepEqual(line.at(-1), { x: 100, y: 0 }, "the last piece is cut to the ink left");

    const zone = { x: 200, y: 0, width: 100, height: 100 };
    const blocked = [];
    extendLine(blocked, { x: 150, y: 50 }, 500, [zone]);
    assert.deepEqual(extendLine(blocked, { x: 210, y: 50 }, 500, [zone]), { used: 0, done: true });
    assert.equal(blocked.length, 1);
    assert.deepEqual(extendLine([], { x: 250, y: 50 }, 500, [zone]), { used: 0, done: true }, "cannot start inside a zone");
});

test("a ball resting on a flat line stops and the level is lost; a ball falling off the bottom is lost", () => {
    const level = LEVELS[0];
    const flat = new BallWorld(level, [[{ x: 100, y: 300 }, { x: 300, y: 300 }]]);
    assert.equal(flat.run(), "lost");
    assert.ok(Math.abs(flat.position.y - (300 - 18 - 5)) < 1, "the ball rests on the line");
    assert.ok(flat.time < 5);
});
