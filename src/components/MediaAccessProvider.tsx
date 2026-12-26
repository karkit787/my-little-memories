'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import type { Album } from '@/data/mockAlbums';
import { SHELF_ALBUMS } from '@/data/shelfAlbums';

type Access = {
  albums: Album[];
  authenticated: boolean;
  checking: boolean;
  unlock: () => Promise<Album[] | null>;
  lock: () => Promise<void>;
};
const Context = createContext<Access | null>(null);

async function readAlbums(): Promise<Album[] | null> {
  const response = await fetch('/api/albums', { cache: 'no-store' });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('The albums are temporarily unavailable.');
  return response.json();
}

export function MediaAccessProvider({ children }: { children: ReactNode }) {
  const [privateAlbums, setPrivateAlbums] = useState<Album[] | null>(null);
  const [checking, setChecking] = useState(true);
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<((albums: Album[] | null) => void)[]>([]);
  const initial = useRef<Promise<Album[] | null> | null>(null);
  useEffect(() => {
    const request = readAlbums().catch(() => null);
    initial.current = request;
    let active = true;
    request.then(albums => {
      if (active) { setPrivateAlbums(albums); setChecking(false); }
    });
    return () => { active = false; };
  }, []);

  function finish(albums: Album[] | null) {
    setPrompt(false);
    const callbacks = pending.current.splice(0);
    callbacks.forEach(resolve => resolve(albums));
  }

  async function unlock() {
    if (privateAlbums) {
      const status = await fetch('/api/media-session', { cache: 'no-store' }).then(response => response.json()).catch(() => null);
      if (status?.authenticated) return privateAlbums;
      setPrivateAlbums(null);
    }
    const restored = checking ? await initial.current : null;
    if (restored) return restored;
    setError('');
    setPrompt(true);
    return new Promise<Album[] | null>(resolve => pending.current.push(resolve));
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/media-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to unlock memories.');
      const albums = await readAlbums();
      if (!albums) throw new Error('Your browser could not save the session.');
      setPrivateAlbums(albums);
      finish(albums);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock memories.');
    } finally { setBusy(false); }
  }

  async function lock() {
    const response = await fetch('/api/media-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ logout: true }) });
    if (response.ok) { setPrivateAlbums(null); window.location.reload(); }
  }

  return <Context.Provider value={{ albums: privateAlbums ?? SHELF_ALBUMS, authenticated: privateAlbums !== null, checking, unlock, lock }}>
    {children}
    {prompt && <div className="memory-lock-backdrop" onKeyDown={event => { if (event.key === 'Escape' && !busy) finish(null); }}>
      <section className="memory-lock scrapbook-paper pixel-box" role="dialog" aria-modal="true" aria-labelledby="memory-lock-title">
        <h2 id="memory-lock-title" className="font-pixel">Private memories</h2>
        <p>Enter the shared password to open our albums and videos.</p>
        <form onSubmit={signIn}>
          <label htmlFor="memory-password">Password</label>
          <input id="memory-password" name="password" type="password" autoComplete="current-password" autoFocus required disabled={busy}/>
          {error && <p role="alert">{error}</p>}
          <div className="memory-lock-actions">
            <button type="button" onClick={() => finish(null)} disabled={busy}>Back</button>
            <button type="submit" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock memories'}</button>
          </div>
        </form>
      </section>
    </div>}
  </Context.Provider>;
}

export function useMediaAccess() {
  const value = useContext(Context);
  if (!value) throw new Error('MediaAccessProvider is missing');
  return value;
}
