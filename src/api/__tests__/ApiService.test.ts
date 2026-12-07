import { captureError } from '../../utils/sentry';
import { ApiService } from '../ApiService';
import {
  APP_VERSION,
  BASE_URL,
  createTestApi,
  jwtExpiringInMinutes,
  makeJwt,
  REFRESH_URL,
  type TestApi,
} from './testUtils';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '9.9.9' } } }));
jest.mock('../../utils/sentry', () => ({ captureError: jest.fn() }));

const NOW = new Date('2026-01-15T12:00:00Z');

describe('ApiService refresh token dates', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reads the expiry date from the refresh token', () => {
    const exp = Math.floor(new Date('2026-01-20T08:30:00Z').getTime() / 1000);
    const api = new ApiService(BASE_URL, makeJwt({ exp }));

    expect(api.getRefreshTokenExpireDate()).toEqual(new Date('2026-01-20T08:30:00Z'));
  });

  it('uses 5 minutes from now when the refresh token has no expiry date', () => {
    const api = new ApiService(BASE_URL, makeJwt({}));

    expect(api.getRefreshTokenExpireDate()).toEqual(new Date('2026-01-15T12:05:00Z'));
  });

  it('knows whether the refresh token is still valid', () => {
    expect(new ApiService(BASE_URL, jwtExpiringInMinutes(1)).isRefreshTokenStillValid()).toBe(true);
    expect(new ApiService(BASE_URL, jwtExpiringInMinutes(-1)).isRefreshTokenStillValid()).toBe(false);
  });

  it('allows getting a new refresh token only in the last 15 minutes before it expires', () => {
    expect(new ApiService(BASE_URL, jwtExpiringInMinutes(16)).canGetNewRefreshToken()).toBe(false);
    expect(new ApiService(BASE_URL, jwtExpiringInMinutes(14)).canGetNewRefreshToken()).toBe(true);
    expect(new ApiService(BASE_URL, jwtExpiringInMinutes(-5)).canGetNewRefreshToken()).toBe(true);
  });
});

describe('ApiService requests', () => {
  let testApi: TestApi;

  beforeEach(() => {
    jest.clearAllMocks();
    testApi = createTestApi({ refreshToken: 'refresh-token-1' });
  });

  afterEach(() => {
    testApi.authMock.restore();
    testApi.apiMock.restore();
  });

  it('gets an access token with the refresh token before the first request', async () => {
    const { api, apiMock, authMock } = testApi;
    apiMock.onGet('/Company').reply(200, []);

    await api.company.all();

    expect(authMock.history.get).toHaveLength(1);
    const refreshRequest = authMock.history.get[0];
    expect(refreshRequest.baseURL).toBe(BASE_URL);
    expect(refreshRequest.url).toBe(REFRESH_URL);
    expect(refreshRequest.headers?.Authorization).toBe('Bearer refresh-token-1');
    expect(refreshRequest.headers?.['Blue10-Mobile-App-Version']).toBe(APP_VERSION);
  });

  it('sends the access token and app version with each request', async () => {
    const { api, apiMock } = testApi;
    apiMock.onGet('/Company').reply(200, []);

    await api.company.all();

    const request = apiMock.history.get[0];
    expect(request.baseURL).toBe(BASE_URL);
    expect(request.headers?.Authorization).toBe('Bearer access-token-1');
    expect(request.headers?.['Blue10-Mobile-App-Version']).toBe(APP_VERSION);
  });

  it('stores the customer from the access token response', async () => {
    const { api, apiMock } = testApi;
    apiMock.onGet('/Company').reply(200, []);

    await api.company.all();

    expect(api.customerId).toBe('customer-1');
    expect(api.customerName).toBe('Blue10 Demo');
  });

  it('gets the access token only once for several requests', async () => {
    const { api, apiMock, authMock } = testApi;
    apiMock.onGet('/Company').reply(200, []);

    await api.company.all();
    await api.company.all();

    expect(authMock.history.get).toHaveLength(1);
    expect(apiMock.history.get).toHaveLength(2);
  });

  it('gets a new access token and retries once after a 401', async () => {
    const { api, apiMock, authMock } = testApi;
    authMock.reset();
    authMock
      .onGet(REFRESH_URL)
      .replyOnce(200, { Token: 'access-token-1' })
      .onGet(REFRESH_URL)
      .replyOnce(200, { Token: 'access-token-2' });
    apiMock
      .onGet('/Company')
      .replyOnce(401)
      .onGet('/Company')
      .replyOnce(200, [{ Id: 'company-1' }]);

    await expect(api.company.all()).resolves.toEqual([{ Id: 'company-1' }]);

    expect(authMock.history.get).toHaveLength(2);
    expect(apiMock.history.get).toHaveLength(2);
    expect(apiMock.history.get[0].headers?.Authorization).toBe('Bearer access-token-1');
    expect(apiMock.history.get[1].headers?.Authorization).toBe('Bearer access-token-2');
    expect(captureError).not.toHaveBeenCalled();
  });

  it('gives up after a second 401 and reports it', async () => {
    const { api, apiMock, authMock } = testApi;
    // Answer 401 a few times, then 500, so a missing retry limit fails this test instead of looping forever.
    let calls = 0;
    apiMock.onGet('/Company').reply(() => (++calls <= 5 ? [401] : [500]));

    await expect(api.company.all()).rejects.toMatchObject({ response: { status: 401 } });

    expect(authMock.history.get).toHaveLength(2);
    expect(apiMock.history.get).toHaveLength(2);
    expect(captureError).toHaveBeenCalledTimes(1);
  });

  it('reports other errors with the request details and passes them on', async () => {
    const { api, apiMock } = testApi;
    apiMock.onGet('/Company').reply(500);

    await expect(api.company.all()).rejects.toMatchObject({ response: { status: 500 } });

    expect(captureError).toHaveBeenCalledWith(
      expect.anything(),
      'Error occurred while performing API request',
      'error',
      {
        baseUrl: BASE_URL,
        method: 'get',
        url: '/Company',
      },
    );
  });

  it('fails the request when no access token can be fetched', async () => {
    const { api, apiMock, authMock } = testApi;
    authMock.reset();
    authMock.onGet(REFRESH_URL).reply(401);
    apiMock.onGet('/Company').reply(200, []);

    await expect(api.company.all()).rejects.toMatchObject({ response: { status: 401 } });

    expect(apiMock.history.get).toHaveLength(0);
  });
});

describe('ApiService.requestNewRefreshToken', () => {
  it('asks for a new refresh token with the current one and stores it', async () => {
    const { api, apiMock, authMock } = createTestApi({ refreshToken: 'refresh-token-1' });
    authMock.reset();
    authMock.onGet(REFRESH_URL).reply(200, { Token: 'refresh-token-2' });

    await expect(api.requestNewRefreshToken()).resolves.toMatchObject({ Token: 'refresh-token-2' });

    expect(authMock.history.get[0].headers?.Authorization).toBe('Bearer refresh-token-1');
    expect(api.refreshToken).toBe('refresh-token-2');

    authMock.restore();
    apiMock.restore();
  });
});
