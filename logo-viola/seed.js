import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const hosted = root.includes(`${path.sep}hbuilds${path.sep}versions${path.sep}`);
const dataDir = process.env.DATA_DIR || (hosted ? path.resolve(root, '../../../../private-data') : path.join(root, 'data'));
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(process.env.DATABASE_PATH || path.join(dataDir, 'logo-questionnaire.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'admin', created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, expires_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS submissions (id TEXT PRIMARY KEY, status TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT); CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, submission_id TEXT NOT NULL, admin_id INTEGER NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS share_links (token TEXT PRIMARY KEY, submission_id TEXT NOT NULL, password_hash TEXT NOT NULL, expires_at TEXT, created_at TEXT NOT NULL, revoked_at TEXT);`);
const email = process.env.ADMIN_EMAIL || 'admin';
const password = process.env.ADMIN_PASSWORD;
if (!password) throw new Error('Set ADMIN_PASSWORD before running db:seed');
db.prepare('INSERT INTO admins (email,password_hash,role,created_at) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash').run(email, bcrypt.hashSync(password, 12), 'super_admin', new Date().toISOString());
if (process.env.SEED_DEMO === 'true') {
  const payload = { brandNameEnglish: 'Demo Atelier', fullName: 'Demo Client', email: 'demo@example.com', industry: 'Branding', languages: ['English'], uploadedLogos: [], logoType: 'Combination Mark', logoStyle: ['Minimal'], aboutBusiness: 'Demo record for admin preview.', personalityTraits: ['Modern'], logoLikes: [], colorFeelings: ['Premium'], usagePlacements: ['Website'] };
  const id = crypto.randomUUID(); const t = new Date().toISOString();
  db.prepare('INSERT OR IGNORE INTO submissions (id,status,payload,created_at,updated_at) VALUES (?, ?, ?, ?, ?)').run(id, 'new', JSON.stringify(payload), t, t);
}
console.log(`Admin ready: ${email}`);
