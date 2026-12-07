import { parseDate, parseDateWithMicro } from '../parseDate';

describe('parseDate', () => {
  it('parses the default API format with a timezone offset', () => {
    expect(parseDate('2022-10-20T06:23:51+00:00').toISOString()).toBe('2022-10-20T06:23:51.000Z');
    expect(parseDate('2022-10-20T08:23:51+02:00').toISOString()).toBe('2022-10-20T06:23:51.000Z');
  });

  it('parses a custom format as local time', () => {
    expect(parseDate('2024-01-15T10:30:00', "yyyy-MM-dd'T'HH:mm:ss")).toEqual(new Date(2024, 0, 15, 10, 30, 0));
  });

  it('returns an invalid date when the value does not match the format', () => {
    expect(Number.isNaN(parseDate('not a date').getTime())).toBe(true);
  });
});

describe('parseDateWithMicro', () => {
  it('parses a date with fractional seconds', () => {
    expect(parseDateWithMicro('2022-10-20T06:23:51.1234567Z').toISOString()).toBe('2022-10-20T06:23:51.123Z');
  });
});
