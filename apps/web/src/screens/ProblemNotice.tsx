import { Notice } from '@ws/ui/components';
import { useTranslation } from 'react-i18next';
import { useUi } from '../ui/store';

/** Lo que salió mal con la simulación o al guardar; el resto de la pantalla sigue andando. */
export function ProblemNotice() {
  const { t } = useTranslation();
  const problem = useUi((s) => s.problem);
  if (!problem) return null;
  return (
    <Notice tone="error">
      {problem.key === 'live.saves.notFound'
        ? t(problem.key, { id: problem.id })
        : t(problem.key, { message: problem.message })}
    </Notice>
  );
}
