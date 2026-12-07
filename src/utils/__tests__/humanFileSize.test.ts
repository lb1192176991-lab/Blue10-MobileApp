import { humanFileSize } from '../humanFileSize';

describe('humanFileSize', () => {
  it('returns "0 Bytes" for zero', () => {
    expect(humanFileSize(0)).toBe('0 Bytes');
  });

  it('keeps values below 1 KB in bytes', () => {
    expect(humanFileSize(500)).toBe('500 Bytes');
  });

  it('uses 1024 as the step between units', () => {
    expect(humanFileSize(1024)).toBe('1 KB');
    expect(humanFileSize(1024 * 1024)).toBe('1 MB');
    expect(humanFileSize(1024 * 1024 * 1024)).toBe('1 GB');
  });

  it('rounds to the given number of decimals and drops trailing zeros', () => {
    expect(humanFileSize(1536)).toBe('1.5 KB');
    expect(humanFileSize(1234567)).toBe('1.18 MB');
    expect(humanFileSize(1234567, 0)).toBe('1 MB');
  });

  it('treats negative decimals as zero decimals', () => {
    expect(humanFileSize(1536, -1)).toBe('2 KB');
  });
});
