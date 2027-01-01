import AxeBuilder from '@axe-core/playwright';
import { expect, firefox, type Page, test } from '@playwright/test';
import type { LiveDebug } from '../src/live/debug';

// Mundo chico (rápido) y un año de control antes del final. La seed 7 es tardía: agricultura hacia
// el −1000 y polities desde el 1 d.C. (ws run); en el 1000 d.C. (k = 13.000) ya hay de todo.
const WORLD = '?seed=7&size=small&map=continents&land=0.3';
const K = 3000;
const K_POLITIES = 13_000;
/** Último estado de la corrida (−12000 → 1900). */
const END_K = 13_900;
const WAIT = { timeout: 120_000, polling: 250 };

type Win = Window & { __live?: LiveDebug };

async function live(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as Win).__live?.status() != null, null, WAIT);
}

async function hashAfterMax(page: Page, k: number): Promise<string> {
  await page.evaluate(() => {
    (window as Win).__live?.setSpeed('max');
  });
  await page.waitForFunction((k) => ((window as Win).__live?.status()?.head ?? 0) > k, k, WAIT);
  return page.evaluate((k) => (window as Win).__live?.hash(k) ?? '', k);
}

/** Violaciones de accesibilidad serias o críticas (axe). El lienzo del mapa queda afuera. */
async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).exclude('canvas').analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

/**
 * Zoom del navegador al 200 % sobre 1280 × 800 (WCAG 1.4.4): la página no se desborda a lo ancho.
 * Una tabla o un gráfico pueden desplazarse adentro de su propio bloque.
 */
async function fitsAt200(page: Page): Promise<void> {
  const before = page.viewportSize();
  await page.setViewportSize({ width: 640, height: 400 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
  if (before) await page.setViewportSize(before);
}

test('vivo: reproduce, simula por delante, muestra polities y asentamientos', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(WORLD);
  await live(page);
  // A 1× la reproducción avanza y el Worker va por delante con el colchón (D49).
  await page.waitForFunction(() => ((window as Win).__live?.status()?.k ?? 0) > 30, null, WAIT);
  const s = await page.evaluate(() => (window as Win).__live?.status());
  expect(s?.head ?? 0).toBeGreaterThan(s?.k ?? 0);
  await expect(page.getByRole('radio', { name: '1×' })).toBeChecked();
  // Más adelante en la corrida el mapa tiene polities y asentamientos.
  await hashAfterMax(page, K_POLITIES);
  const frame = await page.evaluate((k) => (window as Win).__live?.frame(k), K_POLITIES);
  expect(frame?.polities ?? 0).toBeGreaterThan(0);
  expect(frame?.owned ?? 0).toBeGreaterThan(0);
  expect(frame?.settlements ?? 0).toBeGreaterThan(0);
  // Color político (P2.4, D63): ningún par de vecinas en choque, todas con su semilla.
  const political = await page.evaluate((k) => (window as Win).__live?.political(k), K_POLITIES);
  expect(political?.polities ?? 0).toBeGreaterThan(0);
  expect([political?.clashes, political?.unresolved, political?.missingSeeds]).toEqual([0, 0, 0]);
  // Rebobinar con la línea de tiempo: clic al principio.
  const timeline = page.getByRole('slider');
  const box = await timeline.boundingBox();
  if (!box) throw new Error('sin línea de tiempo');
  await page.evaluate(() => {
    (window as Win).__live?.setSpeed(0);
  });
  await page.mouse.click(box.x + 2, box.y + box.height / 2);
  const back = await page.evaluate(() => (window as Win).__live?.status()?.k ?? -1);
  expect(back).toBeLessThan(100);
  expect(errors).toEqual([]);
});

test('guardar a mitad de corrida, recargar, cargar y continuar da el mismo hash', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // Referencia: la corrida sin cortes.
  await page.goto(WORLD);
  await live(page);
  const reference = await hashAfterMax(page, K);

  // Corrida nueva: a 1× el Worker llena el colchón; se pausa y se guarda antes de K.
  await page.goto(WORLD);
  await live(page);
  await page.waitForFunction(
    () => ((window as Win).__live?.status()?.head ?? 0) >= 300,
    null,
    WAIT,
  );
  await page.evaluate(() => {
    (window as Win).__live?.setSpeed(0);
  });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/Guardado hasta/)).toBeVisible();
  const saves = await page.evaluate(() => (window as Win).__live?.saves() ?? Promise.resolve([]));
  expect(saves).toHaveLength(1);
  const saved = saves[0];
  if (!saved) throw new Error('no se guardó');
  expect(saved.years).toBeLessThan(K);

  // Cargar desde la lista de "Crear" (IndexedDB): sigue desde lo guardado y llega al mismo hash.
  await page.goto('/');
  await page.getByRole('button', { name: 'Cargar' }).click();
  await page.waitForURL(/load=/);
  await live(page);
  // Sigue desde lo guardado (y ya avanzó a 1× mientras se leía el estado).
  const resumed = await page.evaluate(() => (window as Win).__live?.status()?.k ?? -1);
  expect(resumed).toBeGreaterThanOrEqual(saved.years);
  expect(resumed).toBeLessThan(saved.years + 200);
  expect(await hashAfterMax(page, K)).toBe(reference);

  // Borrar lo saca de la lista.
  await page.goto('/');
  await page.getByRole('button', { name: 'Borrar' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('Todavía no hay mundos guardados.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('UI v1: crear → vivo → inspector → resumen → ficha; es/en sin regenerar', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error')
      errors.push(`${m.text()} @ ${m.location().url}:${m.location().lineNumber}`);
  });
  await page.goto('/');
  expect(await seriousViolations(page)).toEqual([]);
  await fitsAt200(page);
  await page.getByLabel('Semilla').fill('7');
  await page.getByRole('radio', { name: /^Chico/ }).check();
  await page.getByRole('button', { name: 'Generar mundo' }).click();
  await page.waitForURL(/\/mundo\?/);
  await live(page);
  await hashAfterMax(page, K_POLITIES);
  await page.evaluate((k) => {
    (window as Win).__live?.setSpeed(0);
    (window as Win).__live?.scrub(k);
  }, K_POLITIES);

  // Teletipo → inspector, con el "por qué" a la fecha.
  await page.getByRole('list', { name: 'Últimos eventos' }).getByRole('button').first().click();
  const inspector = page.getByRole('complementary', { name: 'Inspector' });
  await expect(inspector.getByRole('heading', { level: 2 })).not.toBeEmpty();
  const why = inspector.getByRole('button', { name: 'Calcular el porqué' });
  if ((await why.count()) > 0) {
    await why.click();
    await expect(inspector.getByText(/Valores exactos de/)).toBeVisible();
  }

  expect(await seriousViolations(page)).toEqual([]);
  await fitsAt200(page);

  // Resumen: 3 gráficos y listas; una fila abre su ficha.
  await page.getByRole('link', { name: 'Resumen' }).click();
  await page.waitForURL(/\/mundo\/resumen/);
  await expect(page.locator('figcaption')).toHaveCount(3);
  expect(await seriousViolations(page)).toEqual([]);
  await fitsAt200(page);
  await page.getByRole('table', { name: 'Estados' }).getByRole('link').first().click();
  await page.waitForURL(/\/mundo\/resumen\/polity\//);
  await expect(page.getByRole('heading', { name: 'Historia' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await fitsAt200(page);

  // La ficha de una provincia muestra su tierra (D82).
  await page.locator('a[href*="/resumen/province/"]').first().click();
  await page.waitForURL(/\/mundo\/resumen\/province\//);
  // Con nombre propio (D80), no "provincia 128".
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\p{Lu}\p{L}+$/u);
  for (const label of [
    'Paisaje',
    'Río principal',
    'Suelo',
    'Materiales',
    'Yacimientos',
    'Especies silvestres',
  ])
    await expect(page.getByRole('term').filter({ hasText: label })).toBeVisible();
  await expect(page.getByText(/fertilidad .+ cultivable/)).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await fitsAt200(page);

  // Cambiar de idioma cambia la UI y los textos de eventos, sin regenerar el mundo: la sesión es
  // el mismo objeto antes y después (regenerar crearía otra).
  await page.evaluate(() => {
    (window as Win & { __before?: unknown }).__before = (window as Win).__live;
  });
  await page.getByRole('radio', { name: 'English' }).check();
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(page.getByText(/^Generating/)).toHaveCount(0);
  expect(
    await page.evaluate(
      () => (window as Win & { __before?: unknown }).__before === (window as Win).__live,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

/** Link de compartir del mundo abierto (lo arma el panel "Compartir"). */
async function shareLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Compartir' }).click();
  const link = await page
    .getByRole('dialog', { name: 'Compartir este mundo' })
    .getByRole('textbox')
    .inputValue();
  expect(link).toContain('v=');
  return link;
}

/** Abre un link compartido y espera la historia completa; devuelve la huella final que muestra. */
async function openShared(page: Page, link: string): Promise<string> {
  await page.goto(link);
  const done = page.getByText(/Huella final: /);
  await expect(done).toBeVisible({ timeout: 180_000 });
  const text = (await done.textContent()) ?? '';
  return text.replace(/.*Huella final: /, '').trim();
}

/** Huella del color político de toda la corrida (P2.4): la misma en vivo, con link y en otro navegador. */
async function politicalPrint(page: Page): Promise<string> {
  const print = await page.evaluate(
    (k) => (window as Win).__live?.political(k)?.fingerprint ?? '',
    END_K,
  );
  expect(print).toMatch(/^[0-9a-f]{8}$/);
  return print;
}

test('compartir: el link regenera el mundo, simula a máx. y da la misma huella final', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(WORLD);
  await live(page);
  const link = await shareLink(page);
  // Referencia: la misma corrida a máx. hasta el final (k = 13.900, año 1900).
  await page.evaluate(() => {
    (window as Win).__live?.setSpeed('max');
  });
  await page.waitForFunction(
    (k) => ((window as Win).__live?.status()?.head ?? 0) >= k,
    END_K,
    WAIT,
  );
  const reference = await page.evaluate((k) => (window as Win).__live?.hash(k) ?? '', END_K);
  const colors = await politicalPrint(page);
  const fromLink = await openShared(page, link);
  expect(fromLink).toBe(reference);
  expect(await politicalPrint(page)).toBe(colors);
  // Queda en pausa al principio, lista para reproducir.
  const s = await page.evaluate(() => (window as Win).__live?.status());
  expect([s?.k, s?.speed, s?.fastForward]).toEqual([0, 0, 'done']);
  await page.getByRole('button', { name: 'Reproducir desde el principio' }).click();
  await expect(page.getByRole('radio', { name: '1×' })).toBeChecked();
  expect(errors).toEqual([]);
});

test('compartir: el mismo link en otro navegador da la misma huella', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'abre el link de Chromium en Firefox');
  await page.goto(WORLD);
  await live(page);
  const link = await shareLink(page);
  const here = await openShared(page, link);
  const colors = await politicalPrint(page);
  const other = await firefox.launch();
  try {
    const firefoxPage = await other.newPage();
    const there = await openShared(firefoxPage, link);
    expect(there).toBe(here);
    expect(await politicalPrint(firefoxPage)).toBe(colors);
  } finally {
    await other.close();
  }
});

test('compartir: un link de otra versión del motor avisa', async ({ page }) => {
  await page.goto(`${WORLD}&v=0.0.0`);
  await expect(page.getByText(/Este link es del motor 0\.0\.0/)).toBeVisible({
    timeout: 120_000,
  });
});
