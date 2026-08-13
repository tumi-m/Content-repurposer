import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(path.join(DATA_DIR, "repurposer.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'submitted',
    content_type TEXT NOT NULL,
    source_url TEXT,
    source_title TEXT,
    client_name TEXT NOT NULL,
    client_email TEXT,
    notes TEXT,
    transcript TEXT,
    word_count INTEGER DEFAULT 0,
    generated_content TEXT,
    assets_path TEXT,
    delivery_url TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS job_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    asset_type TEXT NOT NULL,
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
  CREATE INDEX IF NOT EXISTS idx_jobs_created ON jobs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_assets_job ON job_assets(job_id);
`);

export const queries = {
  createJob: db.prepare(`
    INSERT INTO jobs (id, content_type, source_url, client_name, client_email, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, 'submitted')
  `),

  getJob: db.prepare(`SELECT * FROM jobs WHERE id = ?`),

  listJobs: db.prepare(`
    SELECT id, status, content_type, source_url, source_title, client_name,
           word_count, error_message, created_at, updated_at, completed_at
    FROM jobs ORDER BY created_at DESC LIMIT ? OFFSET ?
  `),

  countJobs: db.prepare(`SELECT COUNT(*) as count FROM jobs`),

  countJobsByStatus: db.prepare(`
    SELECT status, COUNT(*) as count FROM jobs GROUP BY status
  `),

  updateJobStatus: db.prepare(`
    UPDATE jobs SET status = ?, updated_at = datetime('now') WHERE id = ?
  `),

  updateJobTranscript: db.prepare(`
    UPDATE jobs SET transcript = ?, word_count = ?, source_title = ?,
           status = 'processing', updated_at = datetime('now')
    WHERE id = ?
  `),

  updateJobContent: db.prepare(`
    UPDATE jobs SET generated_content = ?, status = 'generating_assets',
           updated_at = datetime('now')
    WHERE id = ?
  `),

  updateJobComplete: db.prepare(`
    UPDATE jobs SET status = 'completed', assets_path = ?, delivery_url = ?,
           completed_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `),

  updateJobError: db.prepare(`
    UPDATE jobs SET status = 'failed', error_message = ?,
           updated_at = datetime('now')
    WHERE id = ?
  `),

  findDuplicate: db.prepare(`
    SELECT id, status, created_at FROM jobs
    WHERE source_url = ? AND source_url != '' AND status != 'failed'
    ORDER BY created_at DESC LIMIT 1
  `),

  addAsset: db.prepare(`
    INSERT INTO job_assets (job_id, asset_type, filename, file_path, mime_type)
    VALUES (?, ?, ?, ?, ?)
  `),

  getJobAssets: db.prepare(`
    SELECT * FROM job_assets WHERE job_id = ? ORDER BY asset_type, filename
  `),

  getAsset: db.prepare(`
    SELECT * FROM job_assets WHERE job_id = ? AND filename = ?
  `),

  getStats: () => {
    const total = db.prepare("SELECT COUNT(*) as c FROM jobs").get().c;
    const byStatus = {};
    for (const row of queries.countJobsByStatus.all()) {
      byStatus[row.status] = row.count;
    }
    const recentJobs = db
      .prepare(
        `SELECT id, status, client_name, content_type, created_at
       FROM jobs ORDER BY created_at DESC LIMIT 5`
      )
      .all();
    return {
      total,
      completed: byStatus.completed || 0,
      processing:
        (byStatus.submitted || 0) +
        (byStatus.downloading || 0) +
        (byStatus.transcribing || 0) +
        (byStatus.processing || 0) +
        (byStatus.generating_assets || 0) +
        (byStatus.delivering || 0),
      failed: byStatus.failed || 0,
      recentJobs,
    };
  },
};

export default db;
