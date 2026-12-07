import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { ApiService } from '../ApiService';

export const BASE_URL = 'https://api.test.blue10.example';
export const APP_VERSION = '9.9.9';
export const REFRESH_URL = '/AuthorizedUser/RefreshAccessToken';

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * Creates an unsigned JWT. The app only decodes the token to read `exp`, it never checks the signature.
 */
export const makeJwt = (payload: { exp?: number; [key: string]: unknown } = {}) =>
  `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}.signature`;

/** JWT that expires the given number of minutes from now. */
export const jwtExpiringInMinutes = (minutes: number) =>
  makeJwt({ exp: Math.floor((Date.now() + minutes * 60 * 1000) / 1000) });

export type TestApi = {
  api: ApiService;
  /** Mock for axios itself, used by the token refresh calls. */
  authMock: MockAdapter;
  /** Mock for the ApiService's own axios instance, used by all other requests. */
  apiMock: MockAdapter;
};

/**
 * Creates an ApiService with mocked HTTP. The token refresh answers with `accessToken` unless the test sets its own
 * handler for REFRESH_URL first.
 */
export const createTestApi = ({
  refreshToken = jwtExpiringInMinutes(60),
  accessToken = 'access-token-1',
}: { refreshToken?: string; accessToken?: string } = {}): TestApi => {
  const authMock = new MockAdapter(axios);
  authMock.onGet(REFRESH_URL).reply(200, {
    CustomerId: 'customer-1',
    CustomerName: 'Blue10 Demo',
    Token: accessToken,
  });

  const api = new ApiService(BASE_URL, refreshToken);
  const apiMock = new MockAdapter(api.getAxios());

  return { api, apiMock, authMock };
};
