import { expect, type Page, test } from '@playwright/test';
import type { LiveDebug } from '../src/live/debug';
import type { MapDebug } from '../src/map/map-session';

// El mapa 3D (P3.13): modos, leyendas y rótulos sobre un mundo chico en el 1000 d.C.
const WORLD = '?seed=7&size=small&map=continents&land=0.3';
const K = 13_000;
const WAIT = { timeout: 120_000, polling: 250 };

type Win = Window & { __live?: LiveDebug; __mapDebug?: MapDebug };

/** Abre el mundo, simula hasta K y lo deja en pausa ahí. */
async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/mundo${WORLD}${query}`);
  await page.waitForFunction(() => (window as Win).__mapDebug != null, null, WAIT);
  await page.waitForFunction(() => (window as Win).__live?.status() != null, null, WAIT);
  await page.evaluate(() => {
    (window as Win).__live?.setSpeed('max');
  });
  await page.waitForFunction((k) => ((window as Win).__live?.status()?.head ?? 0) > k, K, WAIT);
  await page.evaluate((k) => {
    (window as Win).__live?.setSpeed(0);
    (window as Win).__live?.scrub(k);
  }, K);
}

const labels = (page: Page) => page.evaluate(() => (window as Win).__mapDebug?.labels() ?? []);
const kinds = async (page: Page) =>
  [...new Set((await labels(page)).map(({ id }) => id.split(':')[0] ?? ''))].sort();

test('cada modo cambia la leyenda y qué se nombra', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page);
  const rail = page.getByRole('complementary', { name: 'Modo de mapa' });
  await expect.poll(() => kinds(page), WAIT).toEqual(expect.arrayContaining(['capital', 'polity']));
  await expect(rail.getByText('Un color por estado')).toBeVisible();

  await rail.getByText('Biomas').click();
  await expect(rail.getByText('Selva tropical')).toBeVisible();
  await expect.poll(() => kinds(page), WAIT).not.toContain('polity');
  await expect.poll(() => kinds(page), WAIT).toEqual(expect.arrayContaining(['river', 'sea']));
  expect(await kinds(page)).not.toContain('capital');

  await rail.getByText('Relieve').click();
  await expect(rail.getByText('Altura sobre el mar (m)')).toBeVisible();
  // La M pasa al modo que sigue.
  await page.keyboard.press('m');
  await expect(rail.getByText('Fertilidad del suelo (0 a 100)')).toBeVisible();
  await page.keyboard.press('m');
  await expect(rail.getByText('Un color por estado')).toBeVisible();
  await expect.poll(() => kinds(page), WAIT).toContain('polity');
  expect(errors).toEqual([]);
});

test('los nombres son los del registro y ninguno queda debajo de un panel', async ({ page }) => {
  await open(page);
  await expect.poll(() => kinds(page), WAIT).toContain('polity');
  const names = await page.evaluate(() => (window as Win).__live?.names().polities ?? []);
  const known = new Map(names.map(([id, name]) => [`polity:${id}`, name.toLocaleUpperCase('es')]));
  const placed = await labels(page);
  for (const { id, text } of placed.filter((l) => l.id.startsWith('polity:'))) {
    expect(text).toBe(known.get(id));
  }
  const covers = await page.evaluate(() =>
    [...document.querySelectorAll('[data-covers-map=""]')].map((el) => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    }),
  );
  expect(covers.length).toBeGreaterThanOrEqual(3);
  for (const { id, path } of placed) {
    for (const p of path) {
      const under = covers.some(
        (c) => p.x > c.left && p.x < c.right && p.y > c.top && p.y < c.bottom,
      );
      expect(under, `${id} en ${p.x}, ${p.y}`).toBe(false);
    }
  }
});

test('al cambiar de idioma cambian los nombres del mapa', async ({ page }) => {
  await open(page);
  const seas = async () =>
    (await labels(page)).filter(({ id }) => id.startsWith('sea:')).map(({ text }) => text);
  await expect.poll(async () => (await seas()).length, WAIT).toBeGreaterThan(0);
  for (const text of await seas()) expect(text).toMatch(/^(Mar|Océano) /);
  await page.keyboard.press('?');
  await page.getByRole('radio', { name: 'English' }).check();
  await page.keyboard.press('Escape');
  await expect
    .poll(async () => {
      const texts = await seas();
      return texts.length > 0 && texts.every((text) => / (Sea|Ocean)$/.test(text));
    }, WAIT)
    .toBe(true);
});

test('al abrir la ficha de una provincia, los nombres se corren', async ({ page }) => {
  await open(page);
  await expect.poll(() => kinds(page), WAIT).toContain('polity');
  const { width, height } = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.mouse.click(width / 2, height / 3);
  const inspector = page.locator('aside[data-covers-map]').nth(1);
  await expect(inspector).toBeVisible();
  const left = (await inspector.boundingBox())?.x ?? 0;
  await expect
    .poll(async () => (await labels(page)).flatMap((l) => l.path).some((p) => p.x > left), WAIT)
    .toBe(false);
});
