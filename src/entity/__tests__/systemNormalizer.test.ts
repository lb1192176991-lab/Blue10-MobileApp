import type { UserResponseItem } from '../../api/ApiResponses';
import { normalizeUserFromResponse } from '../system/normalizer';

describe('normalizeUserFromResponse', () => {
  it('maps the API user to the app user', () => {
    const response = {
      Abbreviation: 'JD',
      Email: 'jane.doe@example.com',
      Id: 'user-1',
      IsActive: true,
      IsDeleted: false,
      Name: 'Jane Doe',
      Selectable: true,
    } as unknown as UserResponseItem;

    expect(normalizeUserFromResponse(response)).toEqual({
      abbreviation: 'JD',
      email: 'jane.doe@example.com',
      id: 'user-1',
      isActive: true,
      isDeleted: false,
      isSelectable: true,
      name: 'Jane Doe',
    });
  });
});
