'use client';

import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode, type FormEvent } from 'react';
import type { Album } from '@/data/mockAlbums';

type Access = {
  albums: Album[];
  authenticated: boolean;
  checking: boolean;
  libraryError: string;
  refresh: () => Promise<Album[] | null>;
  unlock: () => Promise<boolean>;
  lock: () => Promise<void>;
};
const Context = createContext<Access | null>(null);

export function MediaAccessProvider({ children }: { children: ReactNode }) {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [libraryError, setLibraryError] = useState('');
  const [prompt, setPrompt] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<((authenticated: boolean) => void)[]>([]);
  const current = useRef<Promise<Album[] | null> | null>(null);
  const lastRead = useRef(0);

  const read = useCallback(function readLibrary(force = false): Promise<Album[] | null> {
    if (current.current) return force ? current.current.then(() => readLibrary(true)) : current.current;
    setChecking(true);
    const request = (async () => {
      try {
        const response = await fetch('/api/albums' + (force ? '?refresh=1' : ''), { cache: 'no-store' });
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'The albums are temporarily unavailable.');
        const albums: Album[] = await response.json();
        setAlbums(albums);
        setLibraryError('');
        return albums;
      } catch (err) {
        setAlbums([]);
        setLibraryError(err instanceof Error ? err.message : 'The albums are temporarily unavailable.');
        return [];
      } finally {
        lastRead.current = Date.now();
        setChecking(false);
      }
    })();
    current.current = request;
    void request.finally(() => { if (current.current === request) current.current = null; });
    return request;
  }, []);

  useEffect(() => {
    void read();
    void checkSession().catch(() => setAuthenticated(false));
    const revalidate = () => {
      if (!document.hidden && Date.now() - lastRead.current >= 300000) void read();
    };
    const timer = window.setInterval(revalidate, 300000);
    window.addEventListener('focus', revalidate);
    document.addEventListener('visibilitychange', revalidate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', revalidate);
      document.removeEventListener('visibilitychange', revalidate);
    };
  }, [read]);

  async function checkSession() {
    const session = await fetch('/api/media-session', { cache: 'no-store' });
    const valid = session.ok && Boolean((await session.json()).authenticated);
    setAuthenticated(valid);
    return valid;
  }

  function finish(valid: boolean) {
    setPrompt(false);
    pending.current.splice(0).forEach(resolve => resolve(valid));
  }

  async function unlock() {
    if (await checkSession().catch(() => false)) return true;
    setError('');
    setPrompt(true);
    return new Promise<boolean>(resolve => pending.current.push(resolve));
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/media-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
      if (!response.ok) throw new Error((await response.json()).error || 'Unable to unlock diagnostics.');
      const valid = await checkSession();
      if (!valid) throw new Error('Your browser could not save the session.');
      finish(valid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unlock diagnostics.');
    } finally { setBusy(false); }
  }

  async function lock() {
    const response = await fetch('/api/media-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ logout: true }) });
    if (response.ok) window.location.reload();
  }

  return <Context.Provider value={{ albums, authenticated, checking, libraryError, refresh: () => read(true), unlock, lock }}>
    {children}
    {prompt && <div className="memory-lock-backdrop" onKeyDown={event => { if (event.key === 'Escape' && !busy) finish(false); }}>
      <section className="memory-lock scrapbook-paper pixel-box" role="dialog" aria-modal="true" aria-labelledby="memory-lock-title">
        <h2 id="memory-lock-title" className="font-pixel">Configuration diagnostics</h2>
        <p>Enter the shared password to access configuration diagnostics.</p>
        <form onSubmit={signIn}>
          <label htmlFor="memory-password">Password</label>
          <input id="memory-password" name="password" type="password" autoComplete="current-password" autoFocus required disabled={busy}/>
          {error && <p role="alert">{error}</p>}
          <div className="memory-lock-actions">
            <button type="button" onClick={() => finish(false)} disabled={busy}>Back</button>
            <button type="submit" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock diagnostics'}</button>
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
