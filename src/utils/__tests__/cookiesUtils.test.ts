import { makeCookies, parseCookies } from '../cookiesUtils';

describe('parseCookies', () => {
  it('returns an empty object for an empty string', () => {
    expect(parseCookies('')).toEqual({});
  });

  it('parses a single cookie', () => {
    expect(parseCookies('refresh_token=abc123')).toEqual({ refresh_token: 'abc123' });
  });

  it('parses several cookies and trims the spaces around names', () => {
    expect(parseCookies('a=1; b=2;c=3')).toEqual({ a: '1', b: '2', c: '3' });
  });
});

describe('makeCookies', () => {
  it('returns an empty string for no items', () => {
    expect(makeCookies([])).toBe('');
  });

  it('joins items as name=value pairs separated by "; "', () => {
    expect(
      makeCookies([
        { name: 'a', value: '1' },
        { name: 'b', value: '2' },
      ]),
    ).toBe('a=1; b=2');
  });

  it('produces output that parseCookies reads back', () => {
    const cookie = makeCookies([
      { name: 'lang', value: 'nl' },
      { name: 'refresh_token', value: 'token-value' },
    ]);
    expect(parseCookies(cookie)).toEqual({ lang: 'nl', refresh_token: 'token-value' });
  });
});
