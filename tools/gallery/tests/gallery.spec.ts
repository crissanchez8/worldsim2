// Accesibilidad de la galería (P2.9): axe sobre cada página (WCAG 2.2 A y AA + buenas prácticas) y
// los recorridos de teclado de los componentes con foco propio.
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

/** Se lista a mano para que cada página sea un test; el primero verifica que no falte ninguna. */
const IDS = [
  'color',
  'tipografia',
  'espacio-y-movimiento',
  'iconos',
  'botones',
  'formulario',
  'superposiciones',
  'avisos',
  'navegacion',
  'datos',
  'porque',
  'entidades',
  'tiempo',
  'graficos',
  'mapa',
  'vivo',
  'ficha',
  'crear',
  'atlas',
];

const violations = async (page: Page) => {
  const { violations: found } = await new AxeBuilder({ page }).analyze();
  return found.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
};

test('la lista de páginas está completa', async ({ page }) => {
  await page.goto('./');
  const hrefs = await page
    .getByRole('navigation', { name: 'Páginas' })
    .getByRole('link')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(IDS.map((id) => `#/${id}`));
});

for (const id of IDS)
  test(`axe: ${id}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(`./#/${id}`);
    await expect(page.locator('h1').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

test('diálogo: abre con teclado, atrapa el foco y Escape lo devuelve', async ({ page }) => {
  await page.goto('./#/superposiciones');
  const trigger = page.getByRole('button', { name: 'Borrar partida' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Borrar la partida guardada' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  await expect(dialog.locator(':focus')).toHaveCount(1);
  await page.waitForTimeout(250); // fin de la entrada: axe mide el contraste final
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('popover y tarjeta de entidad: con teclado, y sin violaciones abiertos', async ({ page }) => {
  await page.goto('./#/superposiciones');
  await page.getByRole('button', { name: 'Compartir' }).press('Enter');
  await expect(page.getByRole('dialog', { name: 'Compartir este mundo' })).toBeVisible();
  await page.waitForTimeout(250);
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  // La tarjeta aparece al llegar con Tab, no solo con el mouse.
  await page.getByRole('button', { name: 'Continuar' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('main').getByRole('link', { name: 'Mautu' })).toBeFocused();
  await expect(page.getByText('19.040.655')).toBeVisible();
});

test('select, radios y deslizador: teclado', async ({ page }) => {
  await page.goto('./#/formulario');
  const select = page.getByRole('combobox', { name: 'Tipo de mapa' });
  await select.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Continentes' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(select).toContainText('Pangea');
  await page.getByRole('radio', { name: /Mediano/ }).focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('radio', { name: /Chico/ })).toBeChecked();
  const slider = page.getByRole('slider', { name: 'Tierra', exact: true });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveAttribute('aria-valuetext', '31 %');
});

test('controles plegados: se abren con teclado y Tab entra a lo que muestran', async ({ page }) => {
  await page.goto('./#/formulario');
  const rain = page.getByRole('slider', { name: 'Lluvia' });
  await expect(rain).toBeHidden();
  await page.locator('summary', { hasText: 'Ajustar a mano' }).focus();
  await page.keyboard.press('Enter');
  await expect(rain).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(rain).toBeFocused();
  await page.locator('summary', { hasText: 'Ajustar a mano' }).press('Space');
  await expect(rain).toBeHidden();
});

test('línea de tiempo: flechas, saltos y extremos', async ({ page }) => {
  await page.goto('./#/tiempo');
  const slider = page.getByRole('slider', { name: 'Línea de tiempo' });
  await expect(slider).toHaveAttribute('aria-valuetext', '1000 d.C.');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '900 d.C.');
  await slider.press('Shift+ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '101 a.C.');
  await slider.press('Home');
  await expect(slider).toHaveAttribute('aria-valuetext', '12.000 a.C.');
  await slider.press('End');
  await expect(slider).toHaveAttribute('aria-valuetext', '1900 d.C.');
});

test('tabla: ordena con teclado y lo anuncia', async ({ page }) => {
  await page.goto('./#/datos');
  const table = page.getByRole('table', { name: 'Estados' });
  const header = table.getByRole('columnheader', { name: 'Nombre' });
  await header.getByRole('button').press('Enter');
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(table.getByRole('row').nth(1)).toContainText('Aeai');
});

test('gráfico: se lee con flechas y como tabla', async ({ page }) => {
  await page.goto('./#/graficos');
  const figure = page.getByRole('figure').first();
  await figure.getByRole('img').focus();
  await page.keyboard.press('Home');
  await expect(figure.getByRole('status')).toContainText('12.000 a.C.');
  await figure.getByRole('button', { name: 'Ver tabla' }).click();
  await expect(figure.getByRole('row')).toHaveCount(25);
  expect(await violations(page)).toEqual([]);
});

test('vista en vivo: atajos, panel plegable y ficha que se cierra', async ({ page }) => {
  await page.goto('./#/vivo');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Atajos de teclado' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // La misma tecla no puede cerrar también la ficha.
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeHidden();
  await page.getByRole('button', { name: 'Plegar los modos de mapa' }).click();
  await expect(page.getByRole('radio', { name: 'Político' })).toBeHidden();
});
