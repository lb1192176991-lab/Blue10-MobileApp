import { useInvoiceActionFormStore } from '../InvoiceActionFormStore';

const state = () => useInvoiceActionFormStore.getState();

describe('InvoiceActionFormStore', () => {
  beforeEach(() => {
    state().reset();
  });

  it('stores the form values', () => {
    state().setComment('Looks good');
    state().setSelectedActionId(2);
    state().setSelectedUserId('user-1');
    state().setHasUserSelected(true);

    expect(state()).toMatchObject({
      comment: 'Looks good',
      hasUserSelected: true,
      selectedActionId: 2,
      selectedUserId: 'user-1',
    });
  });

  it('reset empties the form', () => {
    state().setComment('Looks good');
    state().setSelectedActionId(2);
    state().setSelectedUserId('user-1');
    state().setHasUserSelected(true);

    state().reset();

    expect(state()).toMatchObject({
      comment: '',
      hasUserSelected: false,
      selectedActionId: undefined,
      selectedUserId: '',
    });
  });
});
