import { manipulateAsync } from 'expo-image-manipulator';
import { Image } from 'react-native';

import { deleteFile, readFileAsArrayBuffer } from '../fileSystem';
import { getExifOrientation, getImageSize, maniplateImageIfNeeded } from '../imageUtils';

jest.mock('expo-image-manipulator', () => ({
  FlipType: { Horizontal: 'horizontal', Vertical: 'vertical' },
  SaveFormat: { JPEG: 'jpeg' },
  manipulateAsync: jest.fn(() => Promise.resolve({ uri: 'file:///cache/edited.jpg' })),
}));
jest.mock('../fileSystem', () => ({
  deleteFile: jest.fn(() => Promise.resolve()),
  readFileAsArrayBuffer: jest.fn(),
}));

/**
 * Builds the start of a JPEG file with an EXIF block holding only the orientation tag (0x0112), the way cameras
 * store it. `littleEndian` chooses the byte order of the EXIF data ("II" or "MM").
 */
const jpegWithOrientation = (orientation: number, littleEndian = false): ArrayBuffer => {
  const bytes = new DataView(new ArrayBuffer(40));
  bytes.setUint16(0, 0xffd8); // start of image
  bytes.setUint16(2, 0xffe1); // APP1 (EXIF) marker
  bytes.setUint16(4, 34); // length of the APP1 block
  bytes.setUint32(6, 0x45786966); // "Exif"
  bytes.setUint16(10, 0); // two zero bytes after "Exif"
  // TIFF header, at offset 12
  bytes.setUint16(12, littleEndian ? 0x4949 : 0x4d4d); // "II" or "MM"
  bytes.setUint16(14, 42, littleEndian);
  bytes.setUint32(16, 8, littleEndian); // first directory 8 bytes after the TIFF header
  // directory with one entry, at offset 20
  bytes.setUint16(20, 1, littleEndian);
  bytes.setUint16(22, 0x0112, littleEndian); // tag: orientation
  bytes.setUint16(24, 3, littleEndian); // type: short
  bytes.setUint32(26, 1, littleEndian); // count
  bytes.setUint16(30, orientation, littleEndian); // value
  return bytes.buffer;
};

const mockFile = (buffer: ArrayBuffer) => (readFileAsArrayBuffer as jest.Mock).mockResolvedValue(buffer);

const mockImageSize = (width: number, height: number) =>
  jest.spyOn(Image, 'getSize').mockImplementation((_uri, success) => success(width, height));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('getExifOrientation', () => {
  it.each([1, 3, 6, 8])('reads orientation %i (big endian)', async (orientation) => {
    mockFile(jpegWithOrientation(orientation));

    await expect(getExifOrientation('photo.jpg')).resolves.toBe(orientation);
  });

  it.each([1, 3, 6, 8])('reads orientation %i (little endian)', async (orientation) => {
    mockFile(jpegWithOrientation(orientation, true));

    await expect(getExifOrientation('photo.jpg')).resolves.toBe(orientation);
  });

  it('returns 0 for a file that is not a JPEG', async () => {
    const png = new DataView(new ArrayBuffer(16));
    png.setUint32(0, 0x89504e47);
    mockFile(png.buffer);

    await expect(getExifOrientation('image.png')).resolves.toBe(0);
  });

  it('returns 0 for a JPEG without EXIF data', async () => {
    const jpeg = new DataView(new ArrayBuffer(16));
    jpeg.setUint16(0, 0xffd8);
    jpeg.setUint16(2, 0xffdb); // a different block, not EXIF
    jpeg.setUint16(4, 4);
    mockFile(jpeg.buffer);

    await expect(getExifOrientation('photo.jpg')).resolves.toBe(0);
  });
});

describe('getImageSize', () => {
  it('returns the width and height', async () => {
    mockImageSize(800, 600);

    await expect(getImageSize('photo.jpg')).resolves.toEqual({ height: 600, width: 800 });
  });

  it('fails when the size cannot be read', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, _success, failure) => failure?.(new Error('unreadable')));

    await expect(getImageSize('photo.jpg')).rejects.toThrow('unreadable');
  });
});

describe('maniplateImageIfNeeded', () => {
  it('leaves a small, upright image alone', async () => {
    mockImageSize(1000, 800);
    mockFile(jpegWithOrientation(1));

    await expect(maniplateImageIfNeeded('photo.jpg')).resolves.toBe('photo.jpg');
    expect(manipulateAsync).not.toHaveBeenCalled();
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('shrinks a large image to at most 1521 pixels, keeping its shape', async () => {
    mockImageSize(3042, 2000);
    mockFile(jpegWithOrientation(1));

    await expect(maniplateImageIfNeeded('photo.jpg')).resolves.toBe('file:///cache/edited.jpg');
    expect(manipulateAsync).toHaveBeenCalledWith('photo.jpg', [{ resize: { height: 1000, width: 1521 } }], {
      base64: false,
      compress: 0.9,
      format: 'jpeg',
    });
  });

  it.each([
    [2, [{ flip: 'horizontal' }]],
    [3, [{ rotate: 180 }]],
    [4, [{ rotate: 180 }, { flip: 'horizontal' }]],
    [5, [{ rotate: -90 }, { flip: 'horizontal' }]],
    [6, [{ rotate: -90 }]],
    [7, [{ rotate: 90 }, { flip: 'horizontal' }]],
    [8, [{ rotate: 90 }]],
  ])('turns an image with orientation %i upright', async (orientation, expected) => {
    mockImageSize(1000, 800);
    mockFile(jpegWithOrientation(orientation));

    await maniplateImageIfNeeded('photo.jpg');

    expect((manipulateAsync as jest.Mock).mock.calls[0][1]).toEqual(expected);
  });

  it('deletes the original after saving the changed image', async () => {
    mockImageSize(4000, 3000);
    mockFile(jpegWithOrientation(6));

    await maniplateImageIfNeeded('photo.jpg');

    expect(deleteFile).toHaveBeenCalledWith('photo.jpg');
  });
});
