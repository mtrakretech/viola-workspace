import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getPool } from "./db";

export async function security() {
  const pool = getPool();
  await pool.query("CREATE TABLE IF NOT EXISTS admin_security (id INT PRIMARY KEY, password_hash TEXT NULL, version INT NOT NULL DEFAULT 0)");
  await pool.query("INSERT IGNORE INTO admin_security (id) VALUES (1)");
  const [rows] = await pool.query<import("mysql2").RowDataPacket[]>("SELECT password_hash, version FROM admin_security WHERE id=1");
  return rows[0] as import("mysql2").RowDataPacket & { version: number; password_hash: string | null };
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function verifyPassword(password: unknown, hash: string) {
  if (typeof password !== "string" || password.length > 1024) return false;
  const [salt, value] = hash.split(":");
  const expected = Buffer.from(value, "hex");
  return expected.length === 64 && timingSafeEqual(scryptSync(password, salt, 64), expected);
}
export function sessionValue(state: { version: number }) {
  return createHmac("sha256", process.env.ADMIN_SESSION_SECRET!).update(`${process.env.ADMIN_PASSWORD}:${state.version}`).digest("hex");
}
