import type { MediaItem } from '../../types';
import { mediaKindOf } from '../../types';
import { naturalCompare } from '../format';

export const DRIVE_API = 'https://www.googleapis.com/drive/v3';
/** Same-origin path the service worker turns into an authorised Drive request. */
export const STREAM_PREFIX = 'drive-stream/';

export class DriveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'DriveError';
  }
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  thumbnailLink?: string;
  videoMediaMetadata?: { durationMillis?: string };
}

interface DriveListResponse {
  nextPageToken?: string;
  files: DriveFile[];
}

export function folderQuery(folderId: string): string {
  const safeId = folderId.replace(/['\\]/g, '');
  return (
    `'${safeId}' in parents and trashed = false ` +
    `and (mimeType contains 'audio/' or mimeType contains 'video/')`
  );
}

export function streamUrl(fileId: string, base = import.meta.env.BASE_URL): string {
  return `${base}${STREAM_PREFIX}${encodeURIComponent(fileId)}`;
}

export function toMediaItem(file: DriveFile, base?: string): MediaItem | null {
  const kind = mediaKindOf(file.mimeType);
  if (!kind) return null;
  const ms = Number(file.videoMediaMetadata?.durationMillis);
  return {
    id: file.id,
    name: file.name,
    kind,
    mimeType: file.mimeType,
    src: streamUrl(file.id, base),
    durationMs: Number.isFinite(ms) && ms > 0 ? ms : undefined,
    thumbnail: file.thumbnailLink,
    source: 'drive',
  };
}

function describe(status: number): string {
  if (status === 401) return 'Your Google sign-in expired. Sign in again.';
  if (status === 403 || status === 404) return "Drive says you don't have access to this folder.";
  return `Drive request failed (${status}).`;
}

/** List every audio and video file directly inside a folder, in natural name order. */
export async function listFolderMedia(
  folderId: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MediaItem[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({
      q: folderQuery(folderId),
      fields: 'nextPageToken, files(id, name, mimeType, thumbnailLink, videoMediaMetadata(durationMillis))',
      orderBy: 'name_natural',
      pageSize: '1000',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const res = await fetchImpl(`${DRIVE_API}/files?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new DriveError(describe(res.status), res.status);
    const body = (await res.json()) as DriveListResponse;
    files.push(...body.files);
    pageToken = body.nextPageToken;
  } while (pageToken);

  return files
    .map((f) => toMediaItem(f))
    .filter((item): item is MediaItem => item !== null)
    .sort((a, b) => naturalCompare(a.name, b.name));
}

/** The folder's display name, for the "recent folders" list. */
export async function getFolderName(
  folderId: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const res = await fetchImpl(
    `${DRIVE_API}/files/${encodeURIComponent(folderId)}?fields=name,mimeType&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new DriveError(describe(res.status), res.status);
  const body = (await res.json()) as { name: string; mimeType: string };
  if (body.mimeType !== 'application/vnd.google-apps.folder') {
    throw new DriveError("That link is a file, not a folder.", 400);
  }
  return body.name;
}
