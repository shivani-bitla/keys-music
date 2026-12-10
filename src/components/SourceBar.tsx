import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { MediaItem } from '../types';
import { parseFolderId } from '../lib/drive/folderId';
import { DriveError, getFolderName, listFolderMedia } from '../lib/drive/driveApi';
import { googleAuth, isDriveConfigured } from '../lib/drive/googleAuth';
import { setupStreamWorker } from '../lib/drive/streamWorker';
import { filesToMediaItems } from '../lib/local/localFiles';
import { usePersistentState } from '../hooks/usePersistentState';
import { MusicIcon } from './Icons';

interface Recent {
  id: string;
  name: string;
}
const isRecentList = (v: unknown): v is Recent[] =>
  Array.isArray(v) && v.every((r) => typeof r?.id === 'string' && typeof r?.name === 'string');

interface Props {
  onLoad: (items: MediaItem[], title: string) => void;
  onError: (message: string | null) => void;
}

export function SourceBar({ onLoad, onError }: Props) {
  const [signedIn, setSignedIn] = useState(googleAuth.isSignedIn);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [recents, setRecents] = usePersistentState<Recent[]>('keys-music:recent-folders', [], isRecentList);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => googleAuth.subscribe((token) => setSignedIn(token !== null)), []);

  const signIn = async () => {
    onError(null);
    try {
      // Start the worker alongside sign-in so streams are ready when the queue loads.
      await Promise.all([googleAuth.signIn(), setupStreamWorker()]);
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Sign-in failed.');
    }
  };

  const openFolder = async (folderId: string) => {
    onError(null);
    setBusy(true);
    try {
      const [token, workerReady] = await Promise.all([googleAuth.getToken(), setupStreamWorker()]);
      if (!workerReady) throw new Error('This browser blocked the streaming worker, so Drive files can\'t play here.');
      const [name, items] = await Promise.all([getFolderName(folderId, token), listFolderMedia(folderId, token)]);
      if (items.length === 0) throw new Error('No audio or video files in this folder.');
      onLoad(items, name);
      setRecents((list) => [{ id: folderId, name }, ...list.filter((r) => r.id !== folderId)].slice(0, 5));
      setLink('');
    } catch (error) {
      if (error instanceof DriveError && error.status === 401) googleAuth.invalidate();
      onError(error instanceof Error ? error.message : 'Could not open that folder.');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const id = parseFolderId(link);
    if (!id) {
      onError("That doesn't look like a Drive folder link.");
      return;
    }
    void openFolder(id);
  };

  const onLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const items = filesToMediaItems(Array.from(files));
    if (items.length === 0) {
      onError('No audio or video files in that folder.');
      return;
    }
    onError(null);
    const folder = files[0]?.webkitRelativePath.split('/')[0] || 'Local files';
    onLoad(items, folder);
  };

  return (
    <header className="source-bar">
      <div className="brand">
        <MusicIcon width={26} height={26} />
        <span>Keys Music</span>
      </div>

      <div className="sources">
        {signedIn ? (
          <form className="folder-form" onSubmit={onSubmit}>
            <input
              type="text"
              inputMode="url"
              placeholder="Paste a Google Drive folder link"
              aria-label="Google Drive folder link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <button type="submit" className="button primary" disabled={busy || !link.trim()}>
              {busy ? 'Opening…' : 'Open'}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="button primary"
            onClick={signIn}
            disabled={!isDriveConfigured}
            title={isDriveConfigured ? undefined : 'Set VITE_GOOGLE_CLIENT_ID to enable Google Drive'}
          >
            Sign in with Google
          </button>
        )}

        <button type="button" className="button" onClick={() => fileInput.current?.click()}>
          Open local folder
        </button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept="audio/*,video/*"
          // webkitdirectory isn't in React's types; set it as a plain attribute.
          {...{ webkitdirectory: '' }}
          onChange={(e) => {
            onLocalFiles(e.target.files);
            e.target.value = '';
          }}
        />
        {signedIn && (
          <button type="button" className="button ghost" onClick={() => googleAuth.signOut()}>
            Sign out
          </button>
        )}
      </div>

      {signedIn && recents.length > 0 && (
        <nav className="recents" aria-label="Recent folders">
          {recents.map((r) => (
            <button key={r.id} type="button" className="chip" onClick={() => void openFolder(r.id)} disabled={busy}>
              {r.name}
            </button>
          ))}
        </nav>
      )}
      {!isDriveConfigured && <p className="config-note muted">Drive is off: add a Google client ID in .env.local (see README).</p>}
    </header>
  );
}
