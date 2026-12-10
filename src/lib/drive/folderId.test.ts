import { describe, expect, it } from 'vitest';
import { parseFolderId } from './folderId';

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz_-0123';

describe('parseFolderId', () => {
  it.each([
    [`https://drive.google.com/drive/folders/${ID}?usp=sharing`],
    [`https://drive.google.com/drive/u/1/folders/${ID}`],
    [`https://drive.google.com/open?id=${ID}`],
    [`  ${ID}  `],
  ])('accepts %s', (input) => {
    expect(parseFolderId(input)).toBe(ID);
  });

  it.each([
    [''],
    ['hello'],
    [`https://example.com/drive/folders/${ID}`],
    ['https://drive.google.com/drive/my-drive'],
    ['not a url at all with spaces'],
  ])('rejects %s', (input) => {
    expect(parseFolderId(input)).toBeNull();
  });
});
