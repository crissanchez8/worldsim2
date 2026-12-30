import { describe, expect, it } from 'vitest';
import { createI18n, formatYear } from './index';

describe('@ws/i18n · formatYear', () => {
  it('es', () => {
    const es = createI18n('es');
    expect(formatYear(es, -12000)).toBe('12.000\u00a0a.C.');
    expect(formatYear(es, -1)).toBe('1\u00a0a.C.');
    expect(formatYear(es, 1)).toBe('1\u00a0d.C.');
    expect(formatYear(es, 1900)).toBe('1900\u00a0d.C.');
  });

  it('en', () => {
    const en = createI18n('en');
    expect(formatYear(en, -12000)).toBe('12,000\u00a0BC');
    expect(formatYear(en, 1900)).toBe('1900\u00a0AD');
  });

  it('el año 0 no existe', () => {
    expect(() => formatYear(createI18n('es'), 0)).toThrow();
  });
});
