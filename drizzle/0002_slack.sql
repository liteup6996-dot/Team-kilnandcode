CREATE TABLE IF NOT EXISTS workspace_slack (
 workspace_id TEXT PRIMARY KEY, cipher TEXT NOT NULL, nonce TEXT NOT NULL, updated TEXT NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS slack_oauth_states (
 state_hash TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, expires INTEGER NOT NULL,
 FOREIGN KEY (workspace_id) REFERENCES workspaces(id)
);
