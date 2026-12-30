// Atajos de la vista en vivo (P1.6, P2.11). En las páginas no corren: ahí el teclado es del
// navegador. Los de una sola tecla se pueden apagar en la ayuda.
import { KEY_YEARS } from '@ws/ui/components';
import { useEffect } from 'react';
import type { Speed } from '../live/config';
import { COLOR_MODES } from '../map/colors';
import { isTyping, ownsArrows, ownsSpace, singleKeys } from './keys';
import { setMapMode, useUi } from './store';

const SPEED_KEYS: Readonly<Record<string, Speed>> = { '1': 1, '2': 2, '3': 4, '4': 'max' };

/** Hay un diálogo o un popover abierto: el teclado es suyo. */
const overlayOpen = () => document.querySelector('[role="dialog"]') !== null;

export function useShortcuts(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let resume: Speed = 1;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || overlayOpen()) return;
      const ui = useUi.getState();
      const { session } = ui;
      const director = session?.director;
      if (e.key === 'Escape') {
        ui.select(null);
        return;
      }
      if (e.key === ' ' && !ownsSpace(e.target) && session && director) {
        e.preventDefault();
        if (director.speed === 0) session.setSpeed(resume);
        else {
          resume = director.speed;
          session.setSpeed(0);
        }
        return;
      }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ownsArrows(e.target)) {
        if (!session || !director) return;
        e.preventDefault();
        const years = e.shiftKey ? KEY_YEARS.page : KEY_YEARS.arrow;
        session.scrub(Math.floor(director.playhead) + (e.key === 'ArrowLeft' ? -years : years));
        return;
      }
      if (!singleKeys.enabled) return;
      if (e.key === '?') ui.patch({ helpOpen: true });
      else if (e.key === '[') ui.patch({ railOpen: !ui.railOpen });
      else if (e.key.toLowerCase() === 'm') {
        const next = (COLOR_MODES.indexOf(ui.colorMode) + 1) % COLOR_MODES.length;
        setMapMode(COLOR_MODES[next] ?? 'political');
      } else {
        const speed = SPEED_KEYS[e.key];
        if (speed !== undefined) session?.setSpeed(speed);
      }
    };
    // En captura: hay que mirar si había un diálogo ANTES de que esta misma tecla lo cierre.
    window.addEventListener('keydown', onKey, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
    };
  }, [active]);
}
