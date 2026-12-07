import type {
  GetActionsForInvoiceResponse,
  GetInvoiceAttachmentItem,
  GetInvoiceDetailsResponse,
  GetInvoiceHistoryItem,
  GetInvoiceLineItem,
  GetInvoiceOverviewResponseItem,
  GetInvoicePackingSlipItem,
} from '../../api/ApiResponses';
import {
  normalizeInvoiceActionsFromResponse,
  normalizeInvoiceAttachmentFromResponseItem,
  normalizeInvoiceFromResponse,
  normalizeInvoiceHistoryItemFromResponse,
  normalizeInvoiceLineFromResponse,
  normalizeInvoiceListItemFromResponseItem,
  normalizeInvoicePackingSlipFromResponse,
} from '../invoice/normalizer';

// The API types have many fields the normalizers do not read; the fixtures only fill in what is used.
const invoiceDetails = (overrides: Partial<GetInvoiceDetailsResponse> = {}) =>
  ({
    CompanyDisplayName: 'Blue10 Demo B.V.',
    CompanyId: 'company-1',
    Currency: 'EUR',
    CurrentUserId: 'user-1',
    DocumentDate: '2024-03-01T00:00:00+00:00',
    DocumentNumber: 'INV-2024-001',
    DueDate: '2024-03-31T00:00:00+00:00',
    ExcelDocumentDate: '2024-03-02T00:00:00+00:00',
    GrossAmount: 121,
    Id: 'invoice-1',
    LastAction: 3,
    LastUpdate: '2024-03-05T12:00:00',
    NetAmount: 100,
    PaymentTerm: '30 days',
    RelationName: 'Supplier B.V.',
    Status: 2,
    UserList: ['user-1', 'user-2'],
    WorkflowId: 'WF-42',
    ...overrides,
  }) as unknown as GetInvoiceDetailsResponse;

describe('normalizeInvoiceFromResponse', () => {
  it('maps the API fields to the app invoice', () => {
    expect(normalizeInvoiceFromResponse(invoiceDetails())).toEqual({
      companyId: 'company-1',
      companyName: 'Blue10 Demo B.V.',
      currency: 'EUR',
      currentUserId: 'user-1',
      entryNumber: 'WF-42',
      excelDocumentDate: new Date('2024-03-02T00:00:00Z'),
      expirationDate: new Date('2024-03-31T00:00:00Z'),
      id: 'invoice-1',
      invoiceDate: new Date('2024-03-01T00:00:00Z'),
      invoiceName: 'Supplier B.V.',
      invoiceNumber: 'INV-2024-001',
      lastActionId: 3,
      lastUpdate: '2024-03-05T12:00:00',
      paymentCondition: '30 days',
      statusId: 2,
      subtotal: 100,
      totalToPay: 121,
      userList: ['user-1', 'user-2'],
      vatTotal: 21,
    });
  });

  it('calculates the VAT total as gross minus net', () => {
    expect(normalizeInvoiceFromResponse(invoiceDetails({ GrossAmount: 250, NetAmount: 200 })).vatTotal).toBe(50);
  });

  it('leaves the expiration date empty when there is no due date', () => {
    expect(normalizeInvoiceFromResponse(invoiceDetails({ DueDate: null })).expirationDate).toBeUndefined();
  });

  it('uses an empty user list when the API sends none', () => {
    expect(normalizeInvoiceFromResponse(invoiceDetails({ UserList: undefined })).userList).toEqual([]);
  });
});

describe('normalizeInvoiceListItemFromResponseItem', () => {
  const overviewItem = (overrides: Partial<GetInvoiceOverviewResponseItem> = {}) =>
    ({
      CompanyDisplayName: 'Blue10 Demo B.V.',
      Count: 57,
      Currency: 'EUR',
      DocumentDate: '2024-03-01T00:00:00+00:00',
      DocumentNumber: 'INV-2024-001',
      ExcelDocumentDate: '2024-03-02T09:15:00',
      GrossAmount: 121,
      Id: 'invoice-1',
      RelationName: 'Supplier B.V.',
      ...overrides,
    }) as unknown as GetInvoiceOverviewResponseItem;

  it('maps the API fields to the list item', () => {
    expect(normalizeInvoiceListItemFromResponseItem(overviewItem())).toEqual({
      companyName: 'Blue10 Demo B.V.',
      currency: 'EUR',
      date: new Date('2024-03-01T00:00:00Z'),
      // ExcelDocumentDate has no timezone offset, so it is read as local time
      excelDocumentDate: new Date(2024, 2, 2, 9, 15, 0),
      id: 'invoice-1',
      invoiceName: 'Supplier B.V.',
      invoiceNumber: 'INV-2024-001',
      price: 121,
      totalCount: 57,
    });
  });

  it('uses 0 as the price when there is no gross amount', () => {
    expect(normalizeInvoiceListItemFromResponseItem(overviewItem({ GrossAmount: undefined })).price).toBe(0);
  });

  it('leaves dates empty when the API sends none', () => {
    const item = normalizeInvoiceListItemFromResponseItem(
      overviewItem({ DocumentDate: undefined as unknown as string, ExcelDocumentDate: undefined }),
    );
    expect(item.date).toBeUndefined();
    expect(item.excelDocumentDate).toBeUndefined();
  });
});

describe('small invoice normalizers', () => {
  it('maps an attachment', () => {
    const response = { CanDelete: true, FileName: 'invoice.pdf', Id: 'att-1' } as GetInvoiceAttachmentItem;
    expect(normalizeInvoiceAttachmentFromResponseItem(response)).toEqual({ filename: 'invoice.pdf', id: 'att-1' });
  });

  it('maps a packing slip', () => {
    const response = {
      Id: 'ps-1',
      RelationCode: 'SUP01',
      RelationName: 'Supplier B.V.',
    } as unknown as GetInvoicePackingSlipItem;
    expect(normalizeInvoicePackingSlipFromResponse(response)).toEqual({
      id: 'ps-1',
      relationCode: 'SUP01',
      relationName: 'Supplier B.V.',
    });
  });

  it('maps an invoice line', () => {
    const response = {
      Description: 'Office supplies',
      GrossAmount: 60.5,
      Id: 'line-1',
      LedgerNumber: '4000',
      NetAmount: 50,
    } as unknown as GetInvoiceLineItem;
    expect(normalizeInvoiceLineFromResponse(response)).toEqual({
      description: 'Office supplies',
      grossAmount: 60.5,
      id: 'line-1',
      ledgerNumber: '4000',
      netAmount: 50,
    });
  });

  it('maps a history item and parses its date', () => {
    const response = {
      Action: 5,
      Date: '2024-03-05T12:34:56.789Z',
      FromUser: 'Alice',
      Id: 'hist-1',
      Remark: 'Approved',
      ToUser: 'Bob',
      UserId: 'user-1',
    } as GetInvoiceHistoryItem;
    expect(normalizeInvoiceHistoryItemFromResponse(response)).toEqual({
      action: 5,
      date: new Date('2024-03-05T12:34:56.789Z'),
      fromUser: 'Alice',
      id: 'hist-1',
      remark: 'Approved',
      toUser: 'Bob',
      userId: 'user-1',
    });
  });

  it('maps invoice actions and defaults to no actions', () => {
    const response = {
      SuggestedAction: 1,
      SuggestedRemark: 'Please approve',
      SuggestedUserId: 'user-2',
      UserIds: ['user-1', 'user-2'],
    } as unknown as GetActionsForInvoiceResponse;
    expect(normalizeInvoiceActionsFromResponse(response)).toEqual({
      actions: [],
      suggestedAction: 1,
      suggestedRemark: 'Please approve',
      suggestedUserId: 'user-2',
      userIds: ['user-1', 'user-2'],
    });
    expect(normalizeInvoiceActionsFromResponse({ ...response, Actions: [1, 2] }).actions).toEqual([1, 2]);
  });
});
