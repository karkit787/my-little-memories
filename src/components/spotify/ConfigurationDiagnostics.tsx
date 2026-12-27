'use client';

import { useState } from 'react';

const labels: Record<string, string> = {
  connection: 'Connection', webhookRegistered: 'Webhook registered',
  webhookExpiration: 'Webhook expiration', lastNotification: 'Last notification',
  lastSync: 'Last successful sync', lastFull: 'Last full reconciliation',
  version: 'Library version', pending: 'Sync pending', error: 'Last error',
  albums: 'Albums', photos: 'Photos', videos: 'Videos',
};

type Group = { name: string; variables: { name: string; configured: boolean }[] };

export function ConfigurationDiagnostics() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [drive, setDrive] = useState<Record<string, string | number | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function check() {
    setGroups([]);
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/configuration-diagnostics', { cache: 'no-store' });
      if (!response.ok) throw new Error('Configuration diagnostics are unavailable. Unlock configuration diagnostics and try again.');
      setGroups(await response.json());
      const sync = await fetch('/api/drive/status?diagnostics=1', {cache:'no-store'}); if(sync.ok) setDrive(await sync.json());
    } catch {
      setError('Configuration diagnostics are unavailable. Unlock configuration diagnostics and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/drive/sync', {method:'POST'});
      if (!response.ok) throw Error();
      setDrive(await response.json());
      window.dispatchEvent(new Event('drive-sync-completed'));
      window.dispatchEvent(new Event('drive-library-updated'));
    } catch {
      setError('Google Drive sync unavailable.');
    } finally {
      setBusy(false);
    }
  }

  return <details className="sp-notice">
    <summary>Configuration diagnostics</summary>
    <p>Checks whether environment variables are present. Credentials and connectivity are verified separately.</p>
    <button type="button" disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : 'Check configuration'}</button>
    {error && <p role="alert">{error}</p>}
    <section>
      <h3>Google Drive synchronisation</h3>
      <button disabled={busy} onClick={syncNow}>Sync Now</button>
      <ul>{Object.entries(drive).map(([key,value]) => <li key={key}>
        {labels[key] || key}{' · '}
        {typeof value === 'number' && /last|Expiration/.test(key)
          ? (value ? new Date(value).toLocaleString() : 'Never')
          : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value || 'None')}
      </li>)}</ul>
    </section>
    {groups.map(group => <section key={group.name}>
      <h3>{group.name}</h3>
      <ul>{group.variables.map(variable => <li key={variable.name}>
        <code style={{ overflowWrap: 'anywhere' }}>{variable.name}</code>{' — '}
        <strong>{variable.configured ? 'Configured' : 'Missing'}</strong>
      </li>)}</ul>
    </section>)}
  </details>;
}
