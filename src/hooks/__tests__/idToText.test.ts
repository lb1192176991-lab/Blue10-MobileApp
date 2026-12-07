import { renderHook } from '@testing-library/react-native';

import { Action, Status } from '../../entity/system/enums';
import type { SourceType } from '../queries/useGetSource';
import { useActionIdToCompleteText, useActionIdToText } from '../useActionIdToText';
import { useStatusIdToText } from '../useStatusIdToText';

// Texts per translation source. The hooks prefer the customer's own texts ('Custom') over the standard ones ('Shared').
let mockSources: Partial<Record<SourceType, Record<string, string> | undefined>> = {};
jest.mock('../queries/useGetSource', () => ({
  useGetSource: (source: SourceType) => ({ data: mockSources[source] }),
}));

beforeEach(() => {
  mockSources = {};
});

describe('useStatusIdToText', () => {
  const statusText = (statusId: number) => renderHook(() => useStatusIdToText()).result.current(statusId);

  it('uses the customer text first', () => {
    mockSources = {
      Custom: { STATUS_PENDING: 'Wacht op klant' },
      Shared: { STATUS_PENDING: 'In afwachting' },
    };

    expect(statusText(Status.Status_Pending)).toBe('Wacht op klant');
  });

  it('uses the standard text when the customer has none', () => {
    mockSources = { Custom: {}, Shared: { STATUS_PENDING: 'In afwachting' } };

    expect(statusText(Status.Status_Pending)).toBe('In afwachting');
  });

  it('shows the number and name when no texts are loaded', () => {
    expect(statusText(Status.Status_Pending)).toBe('2: STATUS_PENDING');
  });
});

describe('useActionIdToText', () => {
  const actionText = (actionId: number) => renderHook(() => useActionIdToText()).result.current(actionId);

  it('uses the customer text for the action first', () => {
    mockSources = {
      Custom: { ACTION_APPROVE: 'Akkoord' },
      Shared: { ACTION_APPROVE: 'Goedkeuren' },
    };

    expect(actionText(Action.Action_Approve)).toBe('Akkoord');
  });

  it('uses the standard text when the customer has none', () => {
    mockSources = { Custom: {}, Shared: { ACTION_APPROVE: 'Goedkeuren' } };

    expect(actionText(Action.Action_Approve)).toBe('Goedkeuren');
  });

  it('uses the free action name (Vrije_Actie_n) for actions 1 to 5 before the general name', () => {
    mockSources = { Shared: { ACTIEVRIJ1: 'Actie vrij 1', VRIJE_ACTIE_1: 'Doorsturen naar controller' } };

    expect(actionText(1)).toBe('Doorsturen naar controller');
  });

  it('prefers a customer text over a standard free action text', () => {
    mockSources = {
      Custom: { ACTIEVRIJ1: 'Klant actie 1' },
      Shared: { VRIJE_ACTIE_1: 'Doorsturen naar controller' },
    };

    expect(actionText(1)).toBe('Klant actie 1');
  });

  it('shows the number and name when no texts are loaded', () => {
    expect(actionText(Action.Action_Approve)).toBe('20: ACTION_APPROVE');
  });
});

describe('useActionIdToCompleteText', () => {
  const completeText = (actionId: number) => renderHook(() => useActionIdToCompleteText()).result.current(actionId);

  it('uses the "completed" text of the action first', () => {
    mockSources = { Shared: { ACTION_APPROVE: 'Goedkeuren', ACTION_APPROVE_COMPLETED: 'Goedgekeurd' } };

    expect(completeText(Action.Action_Approve)).toBe('Goedgekeurd');
  });

  it('falls back to the action text', () => {
    mockSources = { Shared: { ACTION_APPROVE: 'Goedkeuren' } };

    expect(completeText(Action.Action_Approve)).toBe('Goedkeuren');
  });

  it('uses customer texts before standard texts', () => {
    mockSources = {
      Custom: { ACTION_APPROVE: 'Akkoord' },
      Shared: { ACTION_APPROVE_COMPLETED: 'Goedgekeurd' },
    };

    expect(completeText(Action.Action_Approve)).toBe('Akkoord');
  });

  it('shows the number and name when no texts are loaded', () => {
    expect(completeText(Action.Action_Approve)).toBe('20: ACTION_APPROVE');
  });
});
