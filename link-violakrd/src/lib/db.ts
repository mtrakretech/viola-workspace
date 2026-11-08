import "server-only";
import mysql, { type Pool } from "mysql2/promise";

declare global {
  // eslint-disable-next-line no-var
  var bioShexPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Configure the MySQL connection in .env.local.");
  if (!globalThis.bioShexPool) {
    globalThis.bioShexPool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
      // Shared hosts drop idle connections and occasionally hand out dead
      // ones. Without these a request can hang until the platform kills it.
      connectTimeout: 10_000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,
      // Rows are small JSON blobs, so a wrong shape is a bug, not a big fetch.
      rowsAsArray: false,
      namedPlaceholders: false,
      multipleStatements: false,
      dateStrings: true,
    });
  }
  return globalThis.bioShexPool;
}
