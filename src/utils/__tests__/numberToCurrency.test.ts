import * as Localization from 'expo-localization';

import { numberToCurrency } from '../numberToCurrency';

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(),
}));

const mockLocale = (languageTag: string | undefined) => {
  (Localization.getLocales as jest.Mock).mockReturnValue(languageTag ? [{ languageTag }] : []);
};

describe('numberToCurrency', () => {
  it('formats euros by default using the device locale', () => {
    mockLocale('nl-NL');
    expect(numberToCurrency(1234.5)).toBe('€ 1.234,50');
  });

  it('formats the given currency', () => {
    mockLocale('en-US');
    expect(numberToCurrency(1234.5, 'USD')).toBe('$1,234.50');
  });

  it('falls back to en-US when the device reports no locale', () => {
    mockLocale(undefined);
    expect(numberToCurrency(1234.5)).toBe('€1,234.50');
  });
});
