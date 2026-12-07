import { en } from '../en';
import { nl } from '../nl';

type Translations = { [key: string]: string | Translations };

// Turns { a: { b: 'x' } } into { 'a.b': 'x' }
const flatten = (value: Translations, prefix = ''): Record<string, string> =>
  Object.entries(value).reduce<Record<string, string>>((result, [key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof item === 'string' ? { ...result, [path]: item } : { ...result, ...flatten(item, path) };
  }, {});

const placeholders = (text: string) => (text.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

const flatEn = flatten(en as unknown as Translations);
const flatNl = flatten(nl as unknown as Translations);

describe('translations', () => {
  it('English and Dutch have the same keys', () => {
    expect(Object.keys(flatNl).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it.each(Object.keys(flatEn))('%s uses the same placeholders in English and Dutch', (key) => {
    expect(placeholders(flatNl[key] ?? '')).toEqual(placeholders(flatEn[key]));
  });

  it('has no empty texts', () => {
    const empty = [
      ...Object.entries(flatEn)
        .filter(([, text]) => text.trim() === '')
        .map(([key]) => `en: ${key}`),
      ...Object.entries(flatNl)
        .filter(([, text]) => text.trim() === '')
        .map(([key]) => `nl: ${key}`),
    ];
    expect(empty).toEqual([]);
  });
});
