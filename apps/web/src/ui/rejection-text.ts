// Por qué el motor rechazó un planeta (P3.11), en palabras y con qué probar.
import type { WorldProblem } from '@ws/worldgen';
import type { TFunction } from 'i18next';

export function rejectionText(t: TFunction, problem: WorldProblem): string {
  return problem.code === 'uninhabitable'
    ? t('ui.rejected.uninhabitable', { habitable: problem.habitable, minimum: problem.minimum })
    : t('ui.rejected.param', { param: problem.param, value: problem.value });
}
