import * as SecureStore from 'expo-secure-store';

import { storeKeySettings } from '@/constants';

import { useSettingsStore } from '../SettingsStore';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
jest.mock('expo-secure-store', () => ({
  deleteItemAsync: jest.fn(() => Promise.resolve()),
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/utils/sentry', () => {
  const captureException = jest.fn();
  return { getSentry: () => ({ captureException }) };
});

const state = () => useSettingsStore.getState();
const defaults = { hasAskedForSavingToCameraRoll: false, saveToCameraRoll: false };

describe('SettingsStore', () => {
  beforeEach(async () => {
    await state().reset();
    jest.clearAllMocks();
  });

  it('starts with the default settings', () => {
    expect(state().settings).toEqual(defaults);
  });

  it('saves to secure storage when a setting changes', () => {
    state().setSetting('saveToCameraRoll', true);

    expect(state().settings.saveToCameraRoll).toBe(true);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      storeKeySettings,
      JSON.stringify({ ...defaults, saveToCameraRoll: true }),
    );
  });

  it('loads saved settings on top of the defaults', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce(JSON.stringify({ saveToCameraRoll: true }));

    await state().load();

    expect(state().settings).toEqual({ ...defaults, saveToCameraRoll: true });
  });

  it('keeps the defaults when nothing is saved', async () => {
    await state().load();

    expect(state().settings).toEqual(defaults);
  });

  it('falls back to the defaults when the saved settings are unreadable', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('not json');

    await state().load();

    expect(state().settings).toEqual(defaults);
  });

  it('reset restores the defaults and removes the saved settings', async () => {
    state().setSetting('saveToCameraRoll', true);

    await state().reset();

    expect(state().settings).toEqual(defaults);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(storeKeySettings);
  });
});
