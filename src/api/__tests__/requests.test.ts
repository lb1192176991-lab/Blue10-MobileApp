import type { AxiosRequestConfig } from 'axios';

import type { GetInvoiceOverviewParams, PostNewActionParams } from '../ApiRequests';
import { BASE_URL, createTestApi, type TestApi } from './testUtils';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '9.9.9' } } }));
jest.mock('../../utils/sentry', () => ({ captureError: jest.fn() }));

let testApi: TestApi;

beforeEach(() => {
  testApi = createTestApi();
  testApi.apiMock.onAny().reply(200, 'response-data');
});

afterEach(() => {
  testApi.authMock.restore();
  testApi.apiMock.restore();
});

/** The single request the test made, with its full URL split into path and query parameters. */
const lastRequest = () => {
  const { history } = testApi.apiMock;
  const all: AxiosRequestConfig[] = [...history.get, ...history.post, ...history.put, ...history.delete];
  expect(all).toHaveLength(1);
  const request = all[0];
  const url = new URL(request.url ?? '', BASE_URL);
  return {
    body: request.data,
    headers: request.headers,
    method: request.method,
    params: request.params,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    queryAll: [...url.searchParams],
    url,
  };
};

describe('CompanyApi', () => {
  it('all: GET /Company', async () => {
    await expect(testApi.api.company.all()).resolves.toBe('response-data');
    expect(lastRequest()).toMatchObject({ method: 'get', path: '/Company' });
  });
});

describe('UserApi', () => {
  it('getAllUsers: GET /User including deleted users', async () => {
    await expect(testApi.api.user.getAllUsers()).resolves.toBe('response-data');
    expect(lastRequest()).toMatchObject({ method: 'get', path: '/User', query: { includeDeleted: 'true' } });
  });

  it('getSelectableUsers: GET /Document/GetSelectableUsers/1', async () => {
    await testApi.api.user.getSelectableUsers();
    expect(lastRequest()).toMatchObject({ method: 'get', path: '/Document/GetSelectableUsers/1' });
  });

  it('getCurrentUser: GET /User/GetCurrentUser', async () => {
    await testApi.api.user.getCurrentUser();
    expect(lastRequest()).toMatchObject({ method: 'get', path: '/User/GetCurrentUser' });
  });
});

describe('TranslationApi', () => {
  it('getSource: GET /Translations/GetBySource with locale and source', async () => {
    await testApi.api.translation.getSource('nl-NL', 'Status');
    const request = lastRequest();
    expect(request).toMatchObject({
      method: 'get',
      path: '/Translations/GetBySource',
      query: { Locale: 'nl-NL', Source: 'Status' },
    });
    expect(request.url.origin).toBe(BASE_URL);
  });
});

describe('FileApi', () => {
  it('startUploadSession: POST /File/StartUploadSession with company and document type', async () => {
    await expect(testApi.api.file.startUploadSession('company-1', 2)).resolves.toBe('response-data');
    expect(lastRequest()).toMatchObject({
      method: 'post',
      params: { companyId: 'company-1', documentType: 2 },
      path: '/File/StartUploadSession',
    });
  });

  it('uploadDocumentForSource: POST the PDF as multipart form data to the session', async () => {
    await testApi.api.file.uploadDocumentForSource('session-1', 'file:///cache/scans/document.pdf');
    const request = lastRequest();
    expect(request).toMatchObject({ method: 'post', path: '/File/UploadDocumentForSource/session-1' });
    expect(request.headers?.['Content-Type']).toBe('multipart/form-data');
    expect(request.body).toBeInstanceOf(FormData);
  });

  it('finalizeUploadSession: PUT /File/FinalizeUploadSession/{session}', async () => {
    await testApi.api.file.finalizeUploadSession('session-1');
    expect(lastRequest()).toMatchObject({ method: 'put', path: '/File/FinalizeUploadSession/session-1' });
  });

  it('importAttachment: POST the PDF to /File/ImportAttachment for the invoice', async () => {
    await testApi.api.file.importAttachment('invoice-1', 'file:///cache/attachment.pdf');
    const request = lastRequest();
    expect(request).toMatchObject({
      method: 'post',
      path: '/File/ImportAttachment',
      query: { documentId: 'invoice-1', documentType: '1' },
    });
    expect(request.headers?.['Content-Type']).toBe('multipart/form-data');
    expect(request.body).toBeInstanceOf(FormData);
  });
});

describe('InvoiceApi', () => {
  const overviewParams: GetInvoiceOverviewParams = { CurrentPage: 1, PageSize: 25, Status: 11 };

  it('overview: POST the filters to /Document/GetOverview for purchase invoices', async () => {
    testApi.apiMock.reset();
    testApi.apiMock.onPost().reply(200, []);

    await testApi.api.invoice.overview(overviewParams);

    const request = lastRequest();
    expect(request).toMatchObject({ method: 'post', path: '/Document/GetOverview', query: { DocumentType: '1' } });
    expect(JSON.parse(request.body)).toEqual(overviewParams);
  });

  it('getTotalCount: returns the Count of the first result', async () => {
    testApi.apiMock.reset();
    testApi.apiMock.onPost().reply(200, [{ Count: 42 }, { Count: 42 }]);

    await expect(testApi.api.invoice.getTotalCount(overviewParams)).resolves.toBe(42);
  });

  it('getTotalCount: returns 0 when there are no invoices', async () => {
    testApi.apiMock.reset();
    testApi.apiMock.onPost().reply(200, []);

    await expect(testApi.api.invoice.getTotalCount(overviewParams)).resolves.toBe(0);
  });

  it('get: POST /Document/GetDetail for the invoice itself', async () => {
    await testApi.api.invoice.get('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'post',
      path: '/Document/GetDetail/',
      query: { documentType: '1', id: 'invoice-1', method: '1' },
    });
  });

  it('getImageCount: GET /DocumentScan/GetImageCountForDocument/{id}', async () => {
    await testApi.api.invoice.getImageCount('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/DocumentScan/GetImageCountForDocument/invoice-1',
      query: { documentId: 'invoice-1', documentType: '1' },
    });
  });

  it('getImage: GET /DocumentScan/GetImageInformationForDocument/{id} for a page', async () => {
    await testApi.api.invoice.getImage('invoice-1', 3);
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/DocumentScan/GetImageInformationForDocument/invoice-1',
      query: { documentId: 'invoice-1', documentType: '1', pageNumber: '3' },
    });
  });

  it('getAttachments: GET /File/GetAttachments/{id}', async () => {
    await testApi.api.invoice.getAttachments('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/File/GetAttachments/invoice-1',
      query: { documentType: '1' },
    });
  });

  it('getPackingSlips: GET /PackingSlip/GetByDocumentId/{id}', async () => {
    await testApi.api.invoice.getPackingSlips('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/PackingSlip/GetByDocumentId/invoice-1',
      query: { documentType: '1' },
    });
  });

  it('getInvoiceLines: GET /InvoiceLine/GetByInvoiceId/{id} for the company, not yet posted in the ERP', async () => {
    await testApi.api.invoice.getInvoiceLines('invoice-1', 'company-1');
    const request = lastRequest();
    expect(request).toMatchObject({
      method: 'get',
      path: '/InvoiceLine/GetByInvoiceId/invoice-1',
      query: { companyId: 'company-1', documentType: '1', isPostedInErp: 'false' },
    });
  });

  it('getInvoiceHistory: GET /History/GetByInvoiceId/{id}', async () => {
    await testApi.api.invoice.getInvoiceHistory('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/History/GetByInvoiceId/invoice-1',
      query: { documentType: '1' },
    });
  });

  it('getActionsForInvoice: GET /DocumentAction/GetActionsForInvoice/{id}', async () => {
    await testApi.api.invoice.getActionsForInvoice('invoice-1');
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/DocumentAction/GetActionsForInvoice/invoice-1',
      query: { documentType: '1' },
    });
  });

  it('getUsersForAction: GET /DocumentAction/GetActionInformation for the action and invoice', async () => {
    await testApi.api.invoice.getUsersForAction('invoice-1', 4);
    expect(lastRequest()).toMatchObject({
      method: 'get',
      path: '/DocumentAction/GetActionInformation/',
      query: { actionId: '4', documentId: 'invoice-1', documentType: '1' },
    });
  });

  it('postNewActions: POST the action to /Document/PostNewAction and return the result code', async () => {
    testApi.apiMock.reset();
    testApi.apiMock.onPost().reply(200, 'Document_Saved_Successfully');
    const params: PostNewActionParams = {
      AutoRouteId: '',
      CurrentUserId: 'user-1',
      DocumentId: 'invoice-1',
      DocumentType: 1,
      LastInvoiceUpdate: '2026-01-15T12:00:00',
      NextAction: 2,
      NextUserId: 'user-2',
      PreviousAction: 1,
      PreviousStatus: 11,
      Remark: 'Approved',
      RouteId: '',
      RouteOption: 0,
    };

    await expect(testApi.api.invoice.postNewActions(params)).resolves.toBe('Document_Saved_Successfully');

    const request = lastRequest();
    expect(request).toMatchObject({ method: 'post', path: '/Document/PostNewAction/' });
    expect(JSON.parse(request.body)).toEqual(params);
  });

  it('getOverviewStatusFilters: GET /Document/GetOverviewStatusFilters/1', async () => {
    await testApi.api.invoice.getOverviewStatusFilters();
    expect(lastRequest()).toMatchObject({ method: 'get', path: '/Document/GetOverviewStatusFilters/1' });
  });
});

describe('InvoiceApi.overview paging', () => {
  const page = (count: number, total: number) =>
    Array.from({ length: count }, (_, i) => ({ Count: total, Id: `${i}` }));

  const overviewWith = async (results: object[], CurrentPage: number, PageSize = 25) => {
    testApi.apiMock.reset();
    testApi.apiMock.onPost().reply(200, results);
    return testApi.api.invoice.overview({ CurrentPage, PageSize });
  };

  it('returns the results and the total from Count', async () => {
    const results = page(25, 100);
    const { data, paging } = await overviewWith(results, 1);

    expect(data).toEqual(results);
    expect(paging).toMatchObject({ current: 1, total: 25, totalResults: 100 });
  });

  it('has no previous page on page 1', async () => {
    const { paging } = await overviewWith(page(25, 100), 1);

    expect(paging.previous).toBeUndefined();
  });

  it('points to the previous page after page 1', async () => {
    const { paging } = await overviewWith(page(25, 100), 3);

    expect(paging.previous).toBe(2);
  });

  it('points to the next page when there are many more results', async () => {
    const { paging } = await overviewWith(page(25, 100), 1);

    expect(paging.next).toBe(2);
  });

  it('has no next page when there are no results', async () => {
    const { paging } = await overviewWith([], 1);

    expect(paging).toEqual({ current: 1, next: undefined, previous: undefined, total: 0, totalResults: 0 });
  });

  it('has no next page when everything fits on page 1', async () => {
    const { paging } = await overviewWith(page(10, 10), 1);

    expect(paging.next).toBeUndefined();
  });
});
