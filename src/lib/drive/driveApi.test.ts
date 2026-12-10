import { describe, expect, it, vi } from 'vitest';
import { DriveError, folderQuery, getFolderName, listFolderMedia, toMediaItem } from './driveApi';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('Drive API', () => {
  it('builds a query for audio and video in the folder', () => {
    expect(folderQuery("abc'd")).toBe(
      "'abcd' in parents and trashed = false and (mimeType contains 'audio/' or mimeType contains 'video/')",
    );
  });

  it('maps files to stream items', () => {
    const item = toMediaItem(
      { id: 'f1', name: 'Talk.mp4', mimeType: 'video/mp4', videoMediaMetadata: { durationMillis: '61000' } },
      '/',
    );
    expect(item).toMatchObject({ id: 'f1', kind: 'video', src: '/drive-stream/f1', durationMs: 61000, source: 'drive' });
    expect(toMediaItem({ id: 'x', name: 'a.pdf', mimeType: 'application/pdf' })).toBeNull();
  });

  it('follows pages, sends the token and sorts naturally', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        json({ nextPageToken: 'p2', files: [{ id: '10', name: 'Part 10.mp3', mimeType: 'audio/mpeg' }] }),
      )
      .mockResolvedValueOnce(json({ files: [{ id: '2', name: 'Part 2.mp3', mimeType: 'audio/mpeg' }] }));

    const items = await listFolderMedia('folder', 'tok', fetchImpl);

    expect(items.map((i) => i.name)).toEqual(['Part 2.mp3', 'Part 10.mp3']);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const [url, init] = fetchImpl.mock.calls[1]!;
    expect(String(url)).toContain('pageToken=p2');
    expect(String(url)).toContain('orderBy=name_natural');
    expect(init?.headers).toEqual({ Authorization: 'Bearer tok' });
  });

  it('turns HTTP errors into readable DriveErrors', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(json({}, 404));
    await expect(listFolderMedia('f', 't', fetchImpl)).rejects.toThrow(DriveError);
    await expect(listFolderMedia('f', 't', fetchImpl)).rejects.toThrow("don't have access");
  });

  it('rejects a file link that is not a folder', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(json({ name: 'a.mp4', mimeType: 'video/mp4' }));
    await expect(getFolderName('f', 't', fetchImpl)).rejects.toThrow('not a folder');
  });
});
