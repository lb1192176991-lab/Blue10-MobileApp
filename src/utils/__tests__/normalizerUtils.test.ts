import { normalizeMap } from '../normalizerUtils';

describe('normalizeMap', () => {
  it('returns an empty array when the value is undefined', () => {
    expect(normalizeMap(undefined, (item) => item)).toEqual([]);
  });

  it('applies the normalizer to every item', () => {
    expect(normalizeMap([{ Id: '1' }, { Id: '2' }], (item) => ({ id: item.Id }))).toEqual([{ id: '1' }, { id: '2' }]);
  });
});
