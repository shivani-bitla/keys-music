const ID = /^[A-Za-z0-9_-]{10,}$/;

/**
 * Accepts a Drive folder link or a bare id and returns the id, or null.
 *   https://drive.google.com/drive/folders/<id>?usp=sharing
 *   https://drive.google.com/drive/u/1/folders/<id>
 *   https://drive.google.com/open?id=<id>
 *   <id>
 */
export function parseFolderId(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  if (ID.test(text)) return text;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (!/(^|\.)drive\.google\.com$/.test(url.hostname)) return null;

  const match = url.pathname.match(/\/folders\/([A-Za-z0-9_-]+)/);
  if (match?.[1] && ID.test(match[1])) return match[1];

  const id = url.searchParams.get('id');
  return id && ID.test(id) ? id : null;
}
