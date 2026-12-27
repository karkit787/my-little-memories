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
  const version = useRef<string | null>(null);
  const lastFallback = useRef(0);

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
        setLibraryError(err instanceof Error ? err.message : 'The albums are temporarily unavailable.');
        return null;
      } finally {
        setChecking(false);
      }
    })();
    current.current = request;
    void request.finally(() => { if (current.current === request) current.current = null; });
    return request;
  }, []);

  useEffect(() => {
    lastFallback.current = Date.now();
    void read();
    void checkSession().catch(() => setAuthenticated(false));
  }, [read]);

  useEffect(() => {

    let active = true, busy = false;
    const revalidate = async () => {
      if (document.hidden || busy) return;
      if (!authenticated) {
        if (Date.now() - lastFallback.current >= 300000) {
          lastFallback.current = Date.now();
          if(await read()) window.dispatchEvent(new Event('drive-library-updated'));
        }
        return;
      }
      busy = true;
      try {
        const response = await fetch('/api/drive/status', {cache:'no-store'});
        if (response.status === 401) { if (active) setAuthenticated(false); return; }
        if (!response.ok) return;
        const data = await response.json();
        if (!active) return;
        if (!data.version) {
          if (Date.now() - lastFallback.current >= 300000) {
            lastFallback.current = Date.now();
            if(await read()) window.dispatchEvent(new Event('drive-library-updated'));
          }
          return;
        }
        if (data.version === version.current) return;
        const albums = await read();
        if (!active || !albums) return;
        version.current = data.version;
        window.dispatchEvent(new Event('drive-library-updated'));
      } catch { /* retain current library during outages */ }
      finally { busy = false; }
    };
    const manualSync = () => { void read(); };
    window.addEventListener('drive-sync-completed', manualSync);
    void revalidate();
    const timer = window.setInterval(revalidate, 20000);
    window.addEventListener('focus', revalidate);
    document.addEventListener('visibilitychange', revalidate);
    return () => {
      active = false;
      window.removeEventListener('drive-sync-completed', manualSync);
      window.clearInterval(timer);
      window.removeEventListener('focus', revalidate);
      document.removeEventListener('visibilitychange', revalidate);
    };
  }, [authenticated, read]);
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

  return <Context.Provider value={{ albums, authenticated, checking, libraryError, refresh: async () => { const result = await read(true); if(result) window.dispatchEvent(new Event("drive-library-updated")); return result; }, unlock, lock }}>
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
            <button type="submit" disabled={busy}>{busy ? 'Unlockingâ€¦' : 'Unlock diagnostics'}</button>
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
