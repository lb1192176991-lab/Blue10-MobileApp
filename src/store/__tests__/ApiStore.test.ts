import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import * as SecureStore from 'expo-secure-store';

import { jwtExpiringInMinutes, makeJwt, REFRESH_URL } from '../../api/__tests__/testUtils';
import { storeKeyBaseUrl, storeKeyRefreshToken } from '../../constants';
import { useApiStore } from '../ApiStore';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '9.9.9' } } }));
jest.mock('../../utils/sentry', () => ({ captureError: jest.fn() }));

const mockSecureStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStore.delete(key);
  }),
  getItemAsync: jest.fn(async (key: string) => mockSecureStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStore.set(key, value);
  }),
}));

const BASE_URL = 'https://api.test.blue10.example';
const state = () => useApiStore.getState();

/** Lets promises that the store starts but does not wait for (such as saving a new token) finish. */
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

let authMock: MockAdapter;

beforeEach(async () => {
  authMock = new MockAdapter(axios);
  await state().clearRefreshToken();
  mockSecureStore.clear();
  jest.clearAllMocks();
});

afterEach(() => {
  authMock.restore();
});

describe('ApiStore.setBaseUrlAndRefreshToken', () => {
  it('saves the token and environment and creates the API', async () => {
    const exp = Math.floor(new Date('2030-01-01T00:00:00Z').getTime() / 1000);
    const token = makeJwt({ exp });

    await state().setBaseUrlAndRefreshToken(token, BASE_URL);

    expect(mockSecureStore.get(storeKeyRefreshToken)).toBe(token);
    expect(mockSecureStore.get(storeKeyBaseUrl)).toBe(BASE_URL);
    expect(state()).toMatchObject({
      baseUrl: BASE_URL,
      hasRefreshToken: true,
      refreshToken: token,
      refreshTokenValidUntil: new Date('2030-01-01T00:00:00Z'),
    });
    expect(state().api?.baseUrl).toBe(BASE_URL);
  });
});

describe('ApiStore.loadRefreshTokenFromStore', () => {
  it('logs in with a saved token that is still valid', async () => {
    const token = jwtExpiringInMinutes(60);
    mockSecureStore.set(storeKeyRefreshToken, token);
    mockSecureStore.set(storeKeyBaseUrl, BASE_URL);

    await state().loadRefreshTokenFromStore();
    await flushPromises();

    expect(state()).toMatchObject({ baseUrl: BASE_URL, hasRefreshToken: true, refreshToken: token });
  });

  it('stays logged out when the saved token has expired', async () => {
    mockSecureStore.set(storeKeyRefreshToken, jwtExpiringInMinutes(-1));
    mockSecureStore.set(storeKeyBaseUrl, BASE_URL);

    await state().loadRefreshTokenFromStore();
    await flushPromises();

    expect(state().hasRefreshToken).toBe(false);
    expect(state().api).toBeUndefined();
  });

  it('stays logged out when nothing is saved', async () => {
    await state().loadRefreshTokenFromStore();
    await flushPromises();

    expect(state().hasRefreshToken).toBe(false);
  });

  it('stays logged out when only the token is saved, without the environment', async () => {
    mockSecureStore.set(storeKeyRefreshToken, jwtExpiringInMinutes(60));

    await state().loadRefreshTokenFromStore();
    await flushPromises();

    expect(state().hasRefreshToken).toBe(false);
  });
});

describe('ApiStore.clearRefreshToken', () => {
  it('removes the saved token and environment and logs out', async () => {
    await state().setBaseUrlAndRefreshToken(jwtExpiringInMinutes(60), BASE_URL);

    await state().clearRefreshToken();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(storeKeyRefreshToken);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(storeKeyBaseUrl);
    expect(mockSecureStore.size).toBe(0);
    expect(state()).toMatchObject({
      api: undefined,
      baseUrl: undefined,
      hasRefreshToken: false,
      refreshToken: undefined,
      refreshTokenValidUntil: undefined,
    });
  });
});

describe('ApiStore.getNewRefreshToken', () => {
  it('returns false when nobody is logged in', async () => {
    await expect(state().getNewRefreshToken()).resolves.toBe(false);
  });

  it('gets and saves a new refresh token in the last 15 minutes before the old one expires', async () => {
    const newToken = jwtExpiringInMinutes(24 * 60);
    authMock.onGet(REFRESH_URL).reply(200, { Token: newToken });
    await state().setBaseUrlAndRefreshToken(jwtExpiringInMinutes(10), BASE_URL);

    await expect(state().getNewRefreshToken()).resolves.toBe(true);
    await flushPromises();

    expect(state()).toMatchObject({ hasRefreshToken: true, refreshToken: newToken });
    expect(mockSecureStore.get(storeKeyRefreshToken)).toBe(newToken);
  });

  it('logs out when getting a new refresh token fails', async () => {
    authMock.onGet(REFRESH_URL).reply(500);
    await state().setBaseUrlAndRefreshToken(jwtExpiringInMinutes(10), BASE_URL);

    await expect(state().getNewRefreshToken()).resolves.toBe(false);
    await flushPromises();

    expect(state().hasRefreshToken).toBe(false);
    expect(mockSecureStore.size).toBe(0);
  });

  it('logs out without asking the server when it is more than 15 minutes too early', async () => {
    await state().setBaseUrlAndRefreshToken(jwtExpiringInMinutes(60), BASE_URL);

    await expect(state().getNewRefreshToken()).resolves.toBe(false);
    await flushPromises();

    expect(authMock.history.get).toHaveLength(0);
    expect(state().hasRefreshToken).toBe(false);
  });
});
