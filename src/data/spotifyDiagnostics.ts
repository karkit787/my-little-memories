export const CALLBACK_EXPLANATIONS = {
  OAUTH_CONSENT_DENIED: 'Spotify authorization was cancelled or denied. Reconnect to grant access.',
  OAUTH_STATE_INVALID: 'The Spotify authorization request expired or could not be verified. Start a new connection.',
  OAUTH_CODE_MISSING: 'Spotify did not return an authorization code. Start a new connection.',
  TOKEN_EXCHANGE_INVALID_CLIENT: 'Spotify rejected the application credentials. Check the Spotify client ID and secret in the production configuration.',
  TOKEN_EXCHANGE_INVALID_GRANT: 'Spotify rejected the authorization code. Check the registered callback URI and reconnect.',
  TOKEN_EXCHANGE_NETWORK_ERROR: 'The server could not reach Spotify to exchange the authorization code.',
  TOKEN_EXCHANGE_REJECTED: 'Spotify rejected the token exchange. Check the Spotify application configuration and permissions.',
  TOKEN_RESPONSE_INVALID: 'Spotify returned an incomplete or invalid token response.',
  TOKEN_ENCRYPTION_FAILED: 'The server could not encrypt the Spotify session.',
  SESSION_DIRECTORY_READ_ONLY: 'The session directory is on a read-only filesystem.',
  SESSION_DIRECTORY_CREATION_FAILED: 'The server could not create the Spotify session directory.',
  SESSION_RECORD_PREPARATION_FAILED: 'The server could not prepare the Spotify session record.',
  SESSION_FILE_WRITE_FAILED: 'The server could not write the encrypted Spotify session.',
  SESSION_FILE_EXPIRY_FAILED: 'The server could not set the session file expiry.',
  SESSION_FILE_RENAME_FAILED: 'The server could not finalize the encrypted session file.',
  SESSION_CLEANUP_FAILED: 'The server could not remove the previous Spotify session.',
  SESSION_COOKIE_FAILED: 'The server could not create the Spotify session cookie.',
  SESSION_STORAGE_UNAVAILABLE: 'The persistent Spotify session store is unavailable. Check the Redis configuration and try again.',
  SESSION_PERSISTENCE_FAILED: 'The server could not persist the encrypted Spotify session.',
  SESSION_REFRESH_BUSY: 'Spotify session renewal is already in progress. Try again shortly.',
  SESSION_INVALID_OR_EXPIRED: 'The Spotify session is missing, invalid or expired. Connect your account again.',
  SPOTIFY_CONFIGURATION_INVALID: 'The Spotify or session storage configuration is missing or invalid.',
  UNKNOWN_CALLBACK_ERROR: 'An unexpected error occurred while establishing the Spotify session.',
} as const;

export type CallbackReason = keyof typeof CALLBACK_EXPLANATIONS;

export function callbackReason(value: string | null | undefined): CallbackReason {
  return value && Object.hasOwn(CALLBACK_EXPLANATIONS, value) ? value as CallbackReason : 'UNKNOWN_CALLBACK_ERROR';
}

export function classifyCallbackFailure(stage: string, upstreamError?: string, code?: string): CallbackReason {
  switch (stage) {
    case 'token exchange request': return 'TOKEN_EXCHANGE_NETWORK_ERROR';
    case 'token exchange rejected':
      if (upstreamError === 'invalid_client') return 'TOKEN_EXCHANGE_INVALID_CLIENT';
      if (upstreamError === 'invalid_grant') return 'TOKEN_EXCHANGE_INVALID_GRANT';
      return 'TOKEN_EXCHANGE_REJECTED';
    case 'token response parsing':
    case 'token response validation':
    case 'refresh token validation': return 'TOKEN_RESPONSE_INVALID';
    case 'token encryption': return 'TOKEN_ENCRYPTION_FAILED';
    case 'session persistence': return 'SESSION_PERSISTENCE_FAILED';
    case 'session directory creation': return code === 'EROFS' ? 'SESSION_DIRECTORY_READ_ONLY' : 'SESSION_DIRECTORY_CREATION_FAILED';
    case 'session record preparation':
    case 'session ID generation': return 'SESSION_RECORD_PREPARATION_FAILED';
    case 'session file write': return 'SESSION_FILE_WRITE_FAILED';
    case 'session file expiry': return 'SESSION_FILE_EXPIRY_FAILED';
    case 'session file rename': return 'SESSION_FILE_RENAME_FAILED';
    case 'previous session cleanup': return 'SESSION_CLEANUP_FAILED';
    case 'session cookie creation': return 'SESSION_COOKIE_FAILED';
    default: return 'UNKNOWN_CALLBACK_ERROR';
  }
}
