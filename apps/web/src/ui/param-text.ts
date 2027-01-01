// La edad y el clima de un planeta, dichos en unidades que se entienden (°C, %) y no como un
// puntaje. Los usan los controles de "Crear" y el título de cada mundo.
import { formatSigned } from '@ws/i18n';
import { CLIMATE_SWING } from '@ws/worldgen';
import type { i18n as I18n, TFunction } from 'i18next';

/** Nombres de la edad del relieve, de la más nueva a la más gastada. */
const AGES = ['newest', 'young', 'middle', 'old', 'oldest'] as const;
/** Pasos de los controles (score): de a un nombre, de a 1 °C y de a 10 %. */
export const AGE_STEP = 1 / (AGES.length - 1);
export const TEMPERATURE_STEP = 1 / CLIMATE_SWING.temperatureC;
export const RAINFALL_STEP = 0.1 / CLIMATE_SWING.rainfall;

export function ageText(t: TFunction, age: number): string {
  return t(`ui.create.ages.${AGES[Math.round(age / AGE_STEP)] ?? 'middle'}`);
}

/** Diferencia de temperatura con la Tierra: "+2 °C". */
export function temperatureText(t: TFunction, i18n: I18n, temperature: number): string {
  const celsius = Math.round(temperature * CLIMATE_SWING.temperatureC);
  return t('ui.create.temperatureValue', { value: formatSigned(i18n, celsius) });
}

/** Diferencia de lluvia con la que daría ese clima: "−20 %". */
export function rainfallText(t: TFunction, i18n: I18n, rainfall: number): string {
  const percent = Math.round(rainfall * CLIMATE_SWING.rainfall * 100);
  return t('ui.create.rainfallValue', { value: formatSigned(i18n, percent) });
}
