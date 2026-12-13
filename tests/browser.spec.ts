import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';

// Tarayıcı denetimleri (2026-12-13'ten beri `npm test`in parçası, kardeşlerdeki gibi Playwright ile): `tests/*.html`
// sayfaları sonucu `#result`'a yazar; `text-browser.cjs` ve `quick-capture-browser.cjs` CDP ile sürer, burada
// Playwright'ın sayfası ve CDP oturumu üstünden aynı kodla çalışır. Sayfalar sahte masaüstü depolaması kullanır.

const require = createRequire(import.meta.url);

async function pageResult(page: Page, path: string): Promise<string> {
  await page.goto(path);
  const result = page.locator('#result');
  await expect(result).not.toHaveText('RUNNING', { timeout: 100_000 });
  return (await result.textContent()) ?? '';
}

/** `helpers/chromium.cjs`'teki tarayıcının arayüzü, Playwright sayfasıyla. */
async function cdpBrowser(page: Page) {
  const client = await page.context().newCDPSession(page);
  // Değerlendirme CDP ile: alan seçimi sayfasının CSP'si (`default-src 'none'`) Playwright'ın eval'ine izin vermez.
  const evaluate = async (expression: string): Promise<unknown> => {
    const response = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    return response.result.value;
  };
  return {
    send: (method: string, params: Record<string, unknown> = {}) => client.send(method as never, params as never),
    evaluate,
    until: async (expression: string) => {
      for (let attempt = 0; attempt < 400; attempt++) {
        if (await evaluate(expression)) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error(`Tarayıcı koşulu gerçekleşmedi: ${expression}`);
    },
    goto: async (url: string) => { await page.goto(url); },
    close: async () => {},
  };
}

for (const tahta of [false, true]) {
  test(`kayıtlar, fotoğraf bağı, silgiler ve kalınlıklar${tahta ? ' (tahta)' : ''}`, async ({ page }) => {
    expect(await pageResult(page, `/tests/storage-ui.html${tahta ? '?tahta=1' : ''}`)).toMatch(/^PASS/);
  });
}

for (const [width, tahta] of [[1600, false], [1600, true], [760, false], [760, true]] as const) {
  test(`kılavuzlar ve araç çubuğu ${width}px${tahta ? ' (tahta)' : ''}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    expect(await pageResult(page, `/tests/guides-ui.html${tahta ? '?tahta=1' : ''}`)).toMatch(/^PASS/);
  });
}

test('metin aracı ve ekran klavyesi (PC, Linux tahta, Windows tahta, web)', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 2000, height: 1200 });
  const { run } = require('./text-browser.cjs');
  expect(await run(await cdpBrowser(page), baseURL, () => {})).toBeGreaterThan(0);
});

test('ekran alıntısı: alan seçimi penceresi ve alıntı paneli', async ({ page, baseURL }) => {
  const { run } = require('./quick-capture-browser.cjs');
  expect(await run(await cdpBrowser(page), baseURL, () => {})).toBeGreaterThan(0);
});
