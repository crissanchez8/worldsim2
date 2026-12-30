// Formatos de la galería (la app usa i18n; acá los textos van directo en español).
export const START_YEAR = -12000;
export const END_K = 13900;

export const people = (n: number) => Math.round(n).toLocaleString('es');
export const millions = (n: number) =>
  n === 0 ? '0' : `${(n / 1e6).toLocaleString('es', { maximumFractionDigits: 0 })} M`;
/** No hay año 0: la marca "0" de un eje es el 1 d.C. */
export const yearText = (year: number) =>
  year < 0 ? `${people(-year)} a.C.` : `${people(Math.max(1, year))} d.C.`;
/** Año del estado con k años completados, sin año 0 (igual que `History.yearOf`). */
export const yearOfK = (k: number) => {
  const y = START_YEAR + Math.max(1, k) - 1;
  return yearText(y < 0 ? y : y + 1);
};
