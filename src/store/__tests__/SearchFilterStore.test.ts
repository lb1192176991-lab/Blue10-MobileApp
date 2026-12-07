import { searchKeys } from '@/constants';

import { convertFilterToObject, type SearchFilterMap, useSearchFilterStore } from '../SearchFilterStore';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));

const state = () => useSearchFilterStore.getState();

describe('SearchFilterStore', () => {
  beforeEach(() => {
    state().reset();
  });

  it('stores and reads back a filter', () => {
    state().setFilter(searchKeys.description, 'office');

    expect(state().getFilter(searchKeys.description)).toBe('office');
  });

  it('returns the default value for a filter that is not set', () => {
    expect(state().getFilter(searchKeys.relation)).toBe('');
    expect(state().getFilter(searchKeys.relation, 'fallback')).toBe('fallback');
  });

  it('reset removes all filters', () => {
    state().setFilter(searchKeys.description, 'office');
    state().reset();

    expect(state().filters.size).toBe(0);
  });
});

describe('convertFilterToObject', () => {
  it('turns the number filters into numbers', () => {
    const filters: SearchFilterMap = new Map([
      [searchKeys.invoiceType, '1'],
      [searchKeys.status, '4'],
      [searchKeys.linkedToDocument, '0'],
    ]);

    const result = convertFilterToObject(filters);

    expect(result.get(searchKeys.invoiceType)).toBe(1);
    expect(result.get(searchKeys.status)).toBe(4);
    expect(result.get(searchKeys.linkedToDocument)).toBe(0);
  });

  it('wraps the user filter in a list', () => {
    const result = convertFilterToObject(new Map([[searchKeys.userList, 'user-1']]));

    expect(result.get(searchKeys.userList)).toEqual(['user-1']);
  });

  it('leaves text filters unchanged and does not change the input', () => {
    const filters: SearchFilterMap = new Map([
      [searchKeys.description, 'office'],
      [searchKeys.status, '4'],
    ]);

    const result = convertFilterToObject(filters);

    expect(result.get(searchKeys.description)).toBe('office');
    expect(filters.get(searchKeys.status)).toBe('4');
  });
});
