import Database from 'better-sqlite3';

const dbPath = process.env.DB_PATH || 'data/app.db';
const sqlite = new Database(dbPath);

// Enable WAL mode for better concurrency
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

// Create better-auth tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS user (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    emailVerified INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    expiresAt TEXT NOT NULL,
    ipAddress TEXT,
    userAgent TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (userId) REFERENCES user(id)
  )
`);

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS account (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    accountId TEXT NOT NULL,
    providerId TEXT NOT NULL,
    accessToken TEXT,
    refreshToken TEXT,
    accessTokenExpiresAt TEXT,
    refreshTokenExpiresAt TEXT,
    scope TEXT,
    idToken TEXT,
    password TEXT,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (userId) REFERENCES user(id)
  )
`);

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS verification (
    id TEXT PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Create notes table
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content_json TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 0,
    public_slug TEXT UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES user(id)
  )
`);

// Create indexes
sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_notes_user_id ON notes(user_id)`);
sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_notes_public_slug ON notes(public_slug)`);
sqlite.exec(`CREATE INDEX IF NOT EXISTS idx_notes_is_public ON notes(is_public)`);

// Auto-update updated_at column on notes update
sqlite.exec(`
  CREATE TRIGGER IF NOT EXISTS update_notes_timestamp
  AFTER UPDATE ON notes
  BEGIN
    UPDATE notes SET updated_at = datetime('now') WHERE id = NEW.id;
  END
`);

// Wrapper to match bun:sqlite API used across the codebase
const db = {
  run(sql: string, params?: unknown[]) {
    const stmt = sqlite.prepare(sql);
    return params ? stmt.run(...params) : stmt.run();
  },
  query<T>(sql: string) {
    return {
      all(...params: unknown[]): T[] {
        return sqlite.prepare(sql).all(...params) as T[];
      },
      get(...params: unknown[]): T | undefined {
        return sqlite.prepare(sql).get(...params) as T | undefined;
      },
    };
  },
  // Expose raw instance for better-auth
  _raw: sqlite,
};

export { db };
