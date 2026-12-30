// Geometría del porqué (puro): el valor que queda después de cada término, en el orden en que el
// motor los aplica. Cada tramo es el cambio REAL que produjo ese término, no una proporción
// decorativa: por eso el mismo "× 1,1" mide distinto según dónde caiga.

export type BreakdownOp = 'add' | 'mul' | 'min' | 'max';

export interface BreakdownStep {
  /** Tramo pintado, como fracción de la escala (0–1). */
  readonly from: number;
  readonly to: number;
  /** El término bajó el valor. */
  readonly down: boolean;
}

function apply(value: number, op: BreakdownOp, amount: number): number {
  switch (op) {
    case 'add':
      return value + amount;
    case 'mul':
      return value * amount;
    case 'min':
      return Math.min(value, amount);
    case 'max':
      return Math.max(value, amount);
  }
}

export function breakdownSteps(
  base: number,
  terms: readonly { readonly op: BreakdownOp; readonly amount: number }[],
): { readonly base: number; readonly steps: readonly BreakdownStep[]; readonly value: number } {
  const totals = [base];
  for (const t of terms) totals.push(apply(totals[totals.length - 1] ?? 0, t.op, t.amount));
  const lo = Math.min(0, ...totals);
  const span = Math.max(0, ...totals) - lo;
  const at = (v: number) => (span > 0 ? (v - lo) / span : 0);
  const steps = terms.map((_, i) => {
    const before = at(totals[i] ?? 0);
    const after = at(totals[i + 1] ?? 0);
    return { from: Math.min(before, after), to: Math.max(before, after), down: after < before };
  });
  return { base: at(base), steps, value: totals[totals.length - 1] ?? base };
}
