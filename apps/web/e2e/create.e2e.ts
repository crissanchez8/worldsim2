import { expect, type Page, test } from '@playwright/test';

// "Crear" y los mundos que no se pueden abrir (P3.11): un planeta imposible y uno de otra versión.
// El frío, la sequía y casi sin mar: el motor lo rechaza.
const IMPOSSIBLE = 'seed=1&size=small&map=continents&land=0.8&temp=-1&rain=-1';
const GENERATE = { timeout: 120_000 };

/** Deja en IndexedDB un mundo guardado por un motor anterior a P3.11 (sin edad ni clima). */
async function saveOldWorld(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('worldsim2', 1);
        open.onupgradeneeded = () => {
          open.result.createObjectStore('worlds', { keyPath: 'id', autoIncrement: true });
          open.result.createObjectStore('files');
        };
        open.onerror = () => {
          reject(open.error ?? new Error('IndexedDB'));
        };
        open.onsuccess = () => {
          const tx = open.result.transaction(['worlds', 'files'], 'readwrite');
          tx.objectStore('worlds').add({
            params: { seed: 7, size: 'small', mapType: 'pangaea', landFraction: 0.3 },
            worldHash: '0',
            engineVersion: '0.7.0',
            years: 13_900,
            lastYear: 1900,
            savedAt: 0,
            size: 3,
          });
          tx.objectStore('files').put(new Uint8Array([1, 2, 3]), 1);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
  );
}

const actTitle = (page: Page) => page.locator('[aria-live] h2');

test('crear: los planetas listos completan los controles, y tocar uno da "A medida"', async ({
  page,
}) => {
  await page.goto('/');
  const image = page.getByRole('img', { name: /^Ejemplo de planeta/ });
  await expect(image).toHaveAttribute('src', '/planets/earth.webp');
  await expect(page.getByRole('slider', { name: 'Tierra' })).toBeHidden();

  await page.getByRole('radio', { name: /^Islas cálidas/ }).check();
  await expect(image).toHaveAttribute('src', '/planets/islands.webp');
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1856);
  await expect(page.getByText('Lluvia: +20\u00a0%')).toBeVisible();

  await page.getByText('Ajustar a mano').click();
  await expect(page.getByRole('radio', { name: 'Archipiélago', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: /^A medida/ })).toHaveCount(0);
  await page.getByRole('slider', { name: 'Lluvia' }).press('ArrowLeft');
  await expect(page.getByRole('radio', { name: /^A medida/ })).toBeChecked();
  await expect(page.getByText('sin tus ajustes')).toBeVisible();
  await page.getByRole('slider', { name: 'Lluvia' }).press('ArrowRight');
  await expect(page.getByRole('radio', { name: /^Islas cálidas/ })).toBeChecked();
});

test('crear: la génesis dibuja el planeta mientras se genera y abre el mundo sola', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => {
    const seen = new Set<string>();
    (window as unknown as { seen: Set<string> }).seen = seen;
    new MutationObserver(() => {
      const title = document.querySelector('[aria-live] h2')?.textContent;
      const canvas = document.querySelector<HTMLCanvasElement>('[role=img] canvas:nth-child(2)');
      const color = canvas?.getContext('2d')?.getImageData(0, canvas.height / 2, 1, 1).data;
      // Un cuadro dibujado es opaco; uno vacío, transparente.
      if (title && color?.[3] === 255) seen.add(title);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await page.getByRole('radio', { name: /^Chico/ }).check();
  await page.getByRole('button', { name: 'Generar mundo' }).click();
  await expect(actTitle(page)).toHaveText('Las placas empujan los continentes');
  await page.waitForURL(/\/mundo\?/, GENERATE);
  const seen = await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
  expect(seen.length, seen.join(' | ')).toBeGreaterThan(2);
});

test('crear: con menos movimiento la génesis cambia de cuadro sin fundido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('radio', { name: /^Chico/ }).check();
  await page.getByRole('button', { name: 'Generar mundo' }).click();
  const canvas = page.locator('[role=img] canvas').first();
  await expect(canvas).toBeAttached();
  const times = await canvas.evaluate((c) => getComputedStyle(c).transitionDuration);
  expect(times.split(',').every((t) => parseFloat(t) === 0)).toBe(true);
  await page.waitForURL(/\/mundo\?/, GENERATE);
});

test('crear: la edad y el clima llegan al mundo por el link', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: /^Chico/ }).check();
  await page.getByText('Ajustar a mano').click();
  await page.getByRole('radio', { name: 'Mar interior', exact: true }).check();
  await page.getByRole('slider', { name: 'Edad de las montañas' }).press('Home');
  await page.getByRole('slider', { name: 'Temperatura' }).press('ArrowRight');
  await page.getByRole('slider', { name: 'Lluvia' }).press('ArrowLeft');
  await expect(page.getByText('Montañas: recién levantadas')).toBeVisible();
  await expect(page.getByText('Temperatura: +1\u00a0°C')).toBeVisible();
  await expect(page.getByText('Lluvia: \u221210\u00a0%')).toBeVisible();
  await page.getByRole('button', { name: 'Generar mundo' }).click();
  await page.waitForURL(/\/mundo\?.*map=inlandSea.*age=0&temp=0\.2&rain=-0\.25/, GENERATE);
  await expect(page.getByText('montañas: Recién levantadas')).toBeVisible(GENERATE);
});

test('un planeta imposible explica por qué, en "Crear" y por link', async ({ page }) => {
  await page.goto(`/mundo?${IMPOSSIBLE}`);
  await expect(page.getByText('En este planeta no habría historia')).toBeVisible(GENERATE);
  await expect(page.getByText(/hacen falta al menos \d+/)).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar el planeta' }).click();
  await page.getByRole('radio', { name: /^Chico/ }).check();
  await page.getByText('Ajustar a mano').click();
  await page.getByRole('slider', { name: 'Tierra' }).press('End');
  await page.getByRole('slider', { name: 'Temperatura' }).press('Home');
  await page.getByRole('slider', { name: 'Lluvia' }).press('Home');
  await page.getByRole('button', { name: 'Generar mundo' }).click();
  await expect(page.getByRole('alert')).toContainText('no habría historia', GENERATE);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('un mundo de otra versión no se abre: se exporta o se borra', async ({ page }) => {
  await page.goto('/');
  await saveOldWorld(page);
  await page.reload();
  await expect(page.getByText('motor 0.7.0')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cargar' })).toHaveCount(0);

  // Por link a ese guardado: se explica, no se genera otro planeta y se puede exportar.
  await page.goto('/mundo?seed=7&size=small&map=pangaea&land=0.3&load=1');
  await expect(page.getByText(/Se guardó con el motor 0\.7\.0/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar el archivo' }).click();
  expect((await download).suggestedFilename()).toBe('worldsim2-7-small-1900ad.wsim');

  await page.getByRole('button', { name: 'Ver mis mundos' }).click();
  await page.getByRole('button', { name: 'Borrar' }).click();
  await page.getByRole('button', { name: 'Sí, borrar' }).click();
  await expect(page.getByText('Todavía no hay mundos guardados.')).toBeVisible();
});
