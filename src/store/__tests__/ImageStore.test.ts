import type { GetCompanyResponseItem } from '../../api/ApiResponses';
import { deleteFile } from '../../utils/fileSystem';
import { DocumentType, useImageStore } from '../ImageStore';

jest.mock('../../utils/fileSystem', () => ({
  deleteFile: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../utils/sentry', () => ({
  captureError: jest.fn(),
}));

const state = () => useImageStore.getState();
const company = (id: string) => ({ Id: id }) as GetCompanyResponseItem;

describe('ImageStore', () => {
  beforeEach(() => {
    useImageStore.setState({ company: undefined, documentType: undefined, images: [], selectedImageIndex: undefined });
    jest.clearAllMocks();
  });

  it('adds images to the end of the list', () => {
    state().addImages(['a.jpg']);
    state().addImages(['b.jpg', 'c.jpg']);

    expect(state().images).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });

  it('only selects an image that exists', () => {
    state().addImages(['a.jpg', 'b.jpg']);

    state().selectImage(1);
    expect(state().selectedImageIndex).toBe(1);

    state().selectImage(2);
    expect(state().selectedImageIndex).toBeUndefined();
  });

  it('deletes the selected image and its file, then selects the next image', () => {
    state().addImages(['a.jpg', 'b.jpg', 'c.jpg']);
    state().selectImage(1);
    state().deleteImage();

    expect(state().images).toEqual(['a.jpg', 'c.jpg']);
    expect(state().selectedImageIndex).toBe(1);
    expect(deleteFile).toHaveBeenCalledWith('b.jpg');
  });

  it('selects the new last image after deleting the last image', () => {
    state().addImages(['a.jpg', 'b.jpg']);
    state().selectImage(1);
    state().deleteImage();

    expect(state().images).toEqual(['a.jpg']);
    expect(state().selectedImageIndex).toBe(0);
  });

  it('clears the selection after deleting the only image', () => {
    state().addImages(['a.jpg']);
    state().selectImage(0);
    state().deleteImage();

    expect(state().images).toEqual([]);
    expect(state().selectedImageIndex).toBeUndefined();
  });

  it('does nothing when no image is selected', () => {
    state().addImages(['a.jpg']);
    state().deleteImage();

    expect(state().images).toEqual(['a.jpg']);
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('clears the document type when a different company is chosen', () => {
    state().setCompany(company('company-1'));
    state().setDocumentType(DocumentType.PURCHASE_INVOICE);

    state().setCompany(company('company-1'));
    expect(state().documentType).toBe(DocumentType.PURCHASE_INVOICE);

    state().setCompany(company('company-2'));
    expect(state().company?.Id).toBe('company-2');
    expect(state().documentType).toBeUndefined();
  });

  it('reset clears everything and deletes all image files', () => {
    state().addImages(['a.jpg', 'b.jpg']);
    state().setCompany(company('company-1'));
    state().setDocumentType(DocumentType.SALES_INVOICE);
    state().selectImage(0);

    state().reset();

    expect(state()).toMatchObject({
      company: undefined,
      documentType: undefined,
      images: [],
      selectedImageIndex: undefined,
    });
    expect(deleteFile).toHaveBeenCalledWith('a.jpg');
    expect(deleteFile).toHaveBeenCalledWith('b.jpg');
  });
});

describe('DocumentType', () => {
  it('has the document type numbers the API expects', () => {
    expect(DocumentType.PURCHASE_INVOICE.documentType).toBe(1);
    expect(DocumentType.SALES_INVOICE.documentType).toBe(2);
    expect(DocumentType.PACKING_SLIP.documentType).toBe(3);
  });

  it('turns into its key when used as a string', () => {
    expect(`${DocumentType.PACKING_SLIP}`).toBe('packing_slip');
  });
});
