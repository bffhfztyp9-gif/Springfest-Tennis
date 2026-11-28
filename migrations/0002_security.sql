ALTER TABLE registrations ADD COLUMN expires_at INTEGER;
ALTER TABLE registrations ADD COLUMN request_id TEXT;
ALTER TABLE registrations ADD COLUMN request_fingerprint TEXT;
CREATE UNIQUE INDEX registrations_request_id ON registrations(request_id);
CREATE INDEX registrations_created_at ON registrations(created_at);
CREATE INDEX registrations_expires_at ON registrations(expires_at);
CREATE TABLE admin_sessions (
  token_hash TEXT PRIMARY KEY NOT NULL,
  auth_version TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX admin_sessions_expiry ON admin_sessions(expires_at);
CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
CREATE INDEX rate_limits_expiry ON rate_limits(reset_at);
