const assert = require("node:assert/strict");
const { browser } = require("./helpers/chromium.cjs");

// Playwright (`tests/browser.spec.ts`) ve doğrudan `node tests/text-browser.cjs` aynı denetimleri çalıştırır.
async function run(b, base, log = console.log) {
    let passed = 0;
    for (const [query, expected] of [
        ["", false], ["?tahta=1", true], ["?tahta=1&platform=win32", false],
        ["?tahta=1&platform=web", false]
    ]) {
        await b.goto(`${base}/tests/text-ui.html${query}`);
        await b.until("window.__textResult !== undefined");
        const result = await b.evaluate("window.__textResult");
        assert.deepEqual(result.failures, [], `${query}: ${JSON.stringify(result.failures)}`);
        assert.equal(result.expectsKeyboard, expected);
        log(`PASS: ${query || "PC"}: ${result.passed} text/keyboard checks`);
        passed += result.passed;
    }
    return passed;
}

async function main() {
    const b = await browser();
    try { await run(b, process.env.DRAW_TEST_URL || "http://127.0.0.1:5173"); } finally { await b.close(); }
}

if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });
module.exports = { run };
