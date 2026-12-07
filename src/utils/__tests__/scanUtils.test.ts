import { createPdf } from 'react-native-images-to-pdf';

import type { GetCompanyResponseItem } from '../../api/ApiResponses';
import type { ApiService } from '../../api/ApiService';
import { DocumentType } from '../../store/ImageStore';
import { deleteFile } from '../fileSystem';
import {
  finishUploadSession,
  prepareDocument,
  startUploadSession,
  UploadProcessError,
  uploadAttachments,
  uploadPdfDocuments,
  UserAbortError,
} from '../scanUtils';
import { captureError } from '../sentry';

jest.mock('expo-file-system/legacy', () => ({ cacheDirectory: 'file:///cache' }));
jest.mock('react-native-images-to-pdf', () => ({ createPdf: jest.fn() }));
jest.mock('unique-slug', () => () => 'abc123');
jest.mock('../fileSystem', () => ({ deleteFile: jest.fn(() => Promise.resolve()) }));
jest.mock('../sentry', () => ({ captureError: jest.fn() }));

const fakeApi = () =>
  ({
    file: {
      finalizeUploadSession: jest.fn(() => Promise.resolve('ok')),
      importAttachment: jest.fn(() => Promise.resolve('ok')),
      startUploadSession: jest.fn(() => Promise.resolve('session-1')),
      uploadDocumentForSource: jest.fn(() => Promise.resolve('ok')),
    },
  }) as unknown as ApiService;

const notAborted = () => false;
const aborted = () => true;
const company = { Id: 'company-1' } as GetCompanyResponseItem;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('prepareDocument', () => {
  it('turns the images into one PDF in the cache folder', async () => {
    (createPdf as jest.Mock).mockResolvedValue('file:///cache/scan-abc123.pdf');

    await expect(prepareDocument(['a.jpg', 'b.jpg'], notAborted)).resolves.toEqual(['file:///cache/scan-abc123.pdf']);

    expect(createPdf).toHaveBeenCalledWith({
      outputPath: 'file:///cache/scan-abc123.pdf',
      pages: [{ imagePath: 'a.jpg' }, { imagePath: 'b.jpg' }],
    });
  });

  it('adds file:// when the PDF path has none', async () => {
    (createPdf as jest.Mock).mockResolvedValue('/cache/scan-abc123.pdf');

    await expect(prepareDocument(['a.jpg'], notAborted)).resolves.toEqual(['file:///cache/scan-abc123.pdf']);
  });

  it('fails when there are no images', async () => {
    await expect(prepareDocument([], notAborted)).rejects.toThrow(UploadProcessError);
    expect(createPdf).not.toHaveBeenCalled();
  });

  it('stops before making the PDF when the user cancelled', async () => {
    await expect(prepareDocument(['a.jpg'], aborted)).rejects.toThrow(UserAbortError);
    expect(createPdf).not.toHaveBeenCalled();
  });

  it('reports a PDF error as an upload error', async () => {
    (createPdf as jest.Mock).mockRejectedValue(new Error('disk full'));

    await expect(prepareDocument(['a.jpg'], notAborted)).rejects.toThrow(UploadProcessError);
  });

  it('treats a PDF error after cancelling as a cancel and logs it', async () => {
    let cancelled = false;
    (createPdf as jest.Mock).mockImplementation(() => {
      cancelled = true;
      return Promise.reject(new Error('interrupted'));
    });

    await expect(prepareDocument(['a.jpg'], () => cancelled)).rejects.toThrow(UserAbortError);
    expect(captureError).toHaveBeenCalled();
  });

  it('deletes the PDF when the user cancels while it was being made', async () => {
    let cancelled = false;
    (createPdf as jest.Mock).mockImplementation(() => {
      cancelled = true;
      return Promise.resolve('file:///cache/scan-abc123.pdf');
    });

    await expect(prepareDocument(['a.jpg'], () => cancelled)).rejects.toThrow(UserAbortError);
    expect(deleteFile).toHaveBeenCalledWith('file:///cache/scan-abc123.pdf');
  });
});

describe('startUploadSession', () => {
  it('starts a session for the company and document type', async () => {
    const api = fakeApi();

    await expect(startUploadSession(api, company, DocumentType.SALES_INVOICE, notAborted)).resolves.toBe('session-1');
    expect(api.file.startUploadSession).toHaveBeenCalledWith('company-1', 2);
  });

  it('fails without a company or document type', async () => {
    const api = fakeApi();

    await expect(startUploadSession(api, undefined, DocumentType.SALES_INVOICE, notAborted)).rejects.toThrow(
      UploadProcessError,
    );
    await expect(startUploadSession(api, company, undefined, notAborted)).rejects.toThrow(UploadProcessError);
    expect(api.file.startUploadSession).not.toHaveBeenCalled();
  });

  it('stops when the user cancelled', async () => {
    const api = fakeApi();

    await expect(startUploadSession(api, company, DocumentType.PURCHASE_INVOICE, aborted)).rejects.toThrow(
      UserAbortError,
    );
    expect(api.file.startUploadSession).not.toHaveBeenCalled();
  });

  it('reports an API error as an upload error', async () => {
    const api = fakeApi();
    jest.mocked(api.file.startUploadSession).mockRejectedValue(new Error('500'));

    await expect(startUploadSession(api, company, DocumentType.PURCHASE_INVOICE, notAborted)).rejects.toThrow(
      UploadProcessError,
    );
  });
});

describe('uploadPdfDocuments', () => {
  it('uploads every PDF to the session in order', async () => {
    const api = fakeApi();

    await uploadPdfDocuments(api, 'session-1', ['one.pdf', 'two.pdf'], notAborted);

    expect(jest.mocked(api.file.uploadDocumentForSource).mock.calls).toEqual([
      ['session-1', 'one.pdf'],
      ['session-1', 'two.pdf'],
    ]);
  });

  it('stops uploading when the user cancels', async () => {
    const api = fakeApi();
    let uploads = 0;
    jest.mocked(api.file.uploadDocumentForSource).mockImplementation(() => {
      uploads++;
      return Promise.resolve('ok');
    });

    await expect(uploadPdfDocuments(api, 'session-1', ['one.pdf', 'two.pdf'], () => uploads >= 1)).rejects.toThrow(
      UserAbortError,
    );
    expect(uploads).toBe(1);
  });

  it('reports an API error as an upload error', async () => {
    const api = fakeApi();
    jest.mocked(api.file.uploadDocumentForSource).mockRejectedValue(new Error('413'));

    await expect(uploadPdfDocuments(api, 'session-1', ['one.pdf'], notAborted)).rejects.toThrow(UploadProcessError);
  });
});

describe('finishUploadSession', () => {
  it('finalizes the session', async () => {
    const api = fakeApi();

    await finishUploadSession(api, 'session-1');
    expect(api.file.finalizeUploadSession).toHaveBeenCalledWith('session-1');
  });

  it('reports an API error as an upload error', async () => {
    const api = fakeApi();
    jest.mocked(api.file.finalizeUploadSession).mockRejectedValue(new Error('500'));

    await expect(finishUploadSession(api, 'session-1')).rejects.toThrow(UploadProcessError);
  });
});

describe('uploadAttachments', () => {
  it('adds every PDF as an attachment to the invoice', async () => {
    const api = fakeApi();

    await uploadAttachments(api, 'invoice-1', ['one.pdf', 'two.pdf'], notAborted);

    expect(jest.mocked(api.file.importAttachment).mock.calls).toEqual([
      ['invoice-1', 'one.pdf'],
      ['invoice-1', 'two.pdf'],
    ]);
  });

  it('stops when the user cancelled', async () => {
    const api = fakeApi();

    await expect(uploadAttachments(api, 'invoice-1', ['one.pdf'], aborted)).rejects.toThrow(UserAbortError);
    expect(api.file.importAttachment).not.toHaveBeenCalled();
  });

  it('reports an API error as an upload error', async () => {
    const api = fakeApi();
    jest.mocked(api.file.importAttachment).mockRejectedValue(new Error('500'));

    await expect(uploadAttachments(api, 'invoice-1', ['one.pdf'], notAborted)).rejects.toThrow(UploadProcessError);
  });
});
