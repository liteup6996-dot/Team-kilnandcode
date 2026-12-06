CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, label TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, label TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, account_id TEXT, expires BIGINT NOT NULL, created TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS callbacks (event_id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expiry BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS workspace_secrets (
 workspace_id TEXT PRIMARY KEY, cipher TEXT NOT NULL, nonce TEXT NOT NULL, updated TEXT NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS workspace_slack (
 workspace_id TEXT PRIMARY KEY, cipher TEXT NOT NULL, nonce TEXT NOT NULL, updated TEXT NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS slack_oauth_states (
 state_hash TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, expires BIGINT NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
CREATE TABLE IF NOT EXISTS private_files (key TEXT PRIMARY KEY, bytes BYTEA NOT NULL);
