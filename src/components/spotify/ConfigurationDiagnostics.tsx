'use client';

import { useState } from 'react';

type Group = { name: string; variables: { name: string; configured: boolean }[] };

export function ConfigurationDiagnostics() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function check() {
    setGroups([]);
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/configuration-diagnostics', { cache: 'no-store' });
      if (!response.ok) throw new Error('Configuration diagnostics are unavailable. Unlock private memories and try again.');
      setGroups(await response.json());
    } catch {
      setError('Configuration diagnostics are unavailable. Unlock private memories and try again.');
    } finally {
      setBusy(false);
    }
  }

  return <details className="sp-notice">
    <summary>Configuration diagnostics</summary>
    <p>Checks whether environment variables are present. Credentials and connectivity are verified separately.</p>
    <button type="button" disabled={busy} onClick={() => void check()}>{busy ? 'Checking…' : 'Check configuration'}</button>
    {error && <p role="alert">{error}</p>}
    {groups.map(group => <section key={group.name}>
      <h3>{group.name}</h3>
      <ul>{group.variables.map(variable => <li key={variable.name}>
        <code style={{ overflowWrap: 'anywhere' }}>{variable.name}</code>{variable.name === 'SPOTIFY_TOKEN_DIRECTORY' && ' (optional)'}{' — '}
        <strong>{variable.configured ? 'Configured' : 'Missing'}</strong>
      </li>)}</ul>
    </section>)}
  </details>;
}
