// Teclado de la vista en vivo: quién se queda con cada tecla. Un campo de texto se queda con todas;
// un radio o un deslizador, solo con las flechas; un botón o un enlace, solo con el espacio.

export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && target.type !== 'radio' && target.type !== 'range';
}

export function ownsArrows(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    (target instanceof HTMLElement &&
      target.closest('[role="slider"], [role="tablist"], [role="img"]') !== null)
  );
}

export function ownsSpace(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a') !== null;
}

const STORAGE_KEY = 'ws.singleKeys';

/**
 * Atajos de una sola tecla (letras, números y signos). Se pueden apagar (WCAG 2.1.4): con dictado
 * por voz, una palabra suelta los activaría. Es una preferencia de este navegador.
 */
export const singleKeys = {
  get enabled(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch {
      return true;
    }
  },
  set(on: boolean): void {
    try {
      localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    } catch {
      // Sin almacenamiento (modo privado estricto) la preferencia no se recuerda.
    }
  },
};
