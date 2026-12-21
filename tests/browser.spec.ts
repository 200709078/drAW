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

// Fotoğrafı kenarlardan kırpma (kullanıcı isteği 2026-12-21): gerçek arayüzde fareyle alt tutamacı yukarı çekmek şıkları
// gizler, fotoğraf küçülmez; Önceki/Sonraki düğmeleri yerinde kalır; sonraki fotoğraf tam gelir, geri dönünce kırpma
// geri gelir; aşağı çekmek ve Geri al gizleneni açar.
test('bağlı fotoğraf: kenardan kırpma', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/tests/crop-ui.html');
  await expect(page.locator('#result')).toHaveText('READY');
  await page.locator('button[aria-label="Klasör bağla"]').click();
  await page.waitForFunction(() => (window as any).cropUi.holder() !== null);

  type Rect = { x: number; y: number; width: number; height: number };
  const state = () => page.evaluate(() => {
    const ui = (window as any).cropUi;
    const image = ui.holder();
    const viewport = ui.viewport();
    const canvas = ui.canvas().getBoundingClientRect();
    const visible = image.getVisibleRect();
    const screen = (x: number, y: number) => ({ x: canvas.left + viewport.worldToScreenX(x), y: canvas.top + viewport.worldToScreenY(y) });
    const button = (label: string) => {
      const element = document.querySelector(`button[aria-label="${label}"]`) as HTMLElement | null;
      return element === null || element.hidden ? null : [element.style.left, element.style.top];
    };
    return {
      source: image.getDataUrl().slice(-40),
      frame: { x: image.getX(), y: image.getY(), width: image.getWidth(), height: image.getHeight() },
      crop: image.getCrop(),
      bottomHandle: screen(visible.x + visible.width / 2, visible.y + visible.height),
      scale: viewport.getScale(),
      nav: [button('Önceki Fotoğraf'), button('Sonraki Fotoğraf')]
    };
  });
  const drag = async (from: { x: number; y: number }, dy: number, shot?: string) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + dy / 2, { steps: 4 });
    await page.mouse.move(from.x, from.y + dy, { steps: 4 });
    if (shot) await page.screenshot({ path: test.info().outputPath(shot) });
    await page.mouse.up();
  };

  const first = await state();
  expect(first.crop).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  expect(first.nav[0]).not.toBeNull();
  const frame: Rect = first.frame;

  // Şıklar fotoğrafın alt dörtte birinde: alt tutamacı yukarı çek.
  const up = -Math.round(frame.height * 0.27 * first.scale);
  await drag(first.bottomHandle, up, 'kirpma-surerken.png');
  const cropped = await state();
  await page.screenshot({ path: test.info().outputPath('kirpma-sonra.png') });
  expect(cropped.frame).toEqual(frame);
  expect(cropped.crop.bottom).toBeCloseTo(-up / first.scale / frame.height, 2);
  expect(cropped.crop.top + cropped.crop.left + cropped.crop.right).toBe(0);
  // Düğmeler görünen kısmın solunda ortalı: alttan kırpınca yukarı kayar, soldaki konumları aynı kalır.
  const top = (nav: (string[] | null)[], index: number) => parseFloat(nav[index]![1]);
  expect(cropped.nav[0]![0]).toBe(first.nav[0]![0]);
  expect(top(first.nav, 0) - top(cropped.nav, 0)).toBeCloseTo(-up / 2, 0);

  await page.locator('button[aria-label="Sonraki Fotoğraf"]').click();
  await expect.poll(async () => (await state()).source).not.toBe(first.source);
  const second = await state();
  expect(second.crop).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  expect(second.frame).toEqual(frame);
  expect(second.nav).toEqual(first.nav);

  await page.locator('button[aria-label="Önceki Fotoğraf"]').click();
  await expect.poll(async () => (await state()).source).toBe(first.source);
  const back = await state();
  expect(back.crop.bottom).toBeCloseTo(cropped.crop.bottom, 5);

  // Aşağı çekmek gizleneni açar (çerçevenin dışına açılmaz); Geri al kırpmayı geri getirir.
  await drag(back.bottomHandle, 400);
  const opened = await state();
  expect(opened.crop.bottom).toBe(0);
  expect(opened.frame).toEqual(frame);
  await page.keyboard.press('Control+z');
  expect((await state()).crop.bottom).toBeCloseTo(cropped.crop.bottom, 5);
});

test('kopmuş bağ: soluk ada dokununca son fotoğraf yeni çizimde açılır', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/tests/crop-ui.html');
  await expect(page.locator('#result')).toHaveText('READY');
  await page.locator('button[aria-label="Klasör bağla"]').click();
  await page.waitForFunction(() => (window as any).cropUi.holder() !== null);
  const source = () => page.evaluate(() => (window as any).cropUi.holder()?.getDataUrl().slice(-40) ?? null);
  const firstSource = await source();
  await page.locator('button[aria-label="Sonraki Fotoğraf"]').click();
  await expect.poll(source).not.toBe(firstSource);
  const lastSource = await source();

  await page.locator('button[aria-label="Klasör bağını kopar"]').click();
  const label = page.locator('.link-status');
  await expect(label).toHaveText('\\sorular\\2.png (bağ yok)');
  await expect(label).toHaveClass(/link-status--reopen/);
  await expect(label).toHaveAttribute('title', 'Son fotoğrafı yeniden aç');
  const before = await page.evaluate(() => (window as any).cropUi.state());

  await label.click();
  await expect(label).toHaveText('\\sorular\\2.png');
  const after = await page.evaluate(() => (window as any).cropUi.state());
  expect(after.drawingId).not.toBe(before.drawingId);
  expect(after.images).toBe(1);
  expect(await source()).toBe(lastSource);
  await expect(page.locator('button[aria-label="Önceki Fotoğraf"]')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('son-fotograf-yeniden.png') });
  // Önceki çizim fotoğrafıyla kayıtlı kaldı.
  await expect.poll(() => page.evaluate((id) => (window as any).cropUi.savedImages(id), before.drawingId)).toBe(1);
});
