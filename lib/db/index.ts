import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const g = globalThis as unknown as { pgPool?: Pool };
function makePool() {
  const building = process.env.NEXT_PHASE === "phase-production-build";
  const url = process.env.DATABASE_URL ?? (building ? "postgres://build:build@localhost:5432/build" : undefined);
  if (!url) throw new Error("DATABASE_URL is not set");
  const ca = process.env.DATABASE_CA?.replace(/\\n/g, "\n");
  if (!ca && process.env.DATABASE_SSL_INSECURE !== "1" && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_CA is required in production (Supabase > Settings > Database > SSL certificate)");
  // Remove ssl* query params: pg lets them override the explicit `ssl` option below (sslmode=require => strict verify => SELF_SIGNED_CERT_IN_CHAIN).
  const clean = url.replace(/([?&])(sslmode|sslrootcert|sslcert|sslkey|uselibpqcompat)=[^&]*/g, "$1").replace(/[?&]+$/, "").replace(/\?&/, "?").replace(/&&+/g, "&");
  // Strict certificate verification only in production (needs DATABASE_CA). In dev the TLS link is still encrypted, just not pinned.
  // Escape hatch (NOT recommended): DATABASE_SSL_INSECURE=1 keeps TLS encryption but skips certificate verification. Prefer a correct DATABASE_CA.
  const insecure = process.env.DATABASE_SSL_INSECURE === "1";
  const strict = process.env.NODE_ENV === "production" && !!ca && !insecure;
  if (insecure && process.env.NODE_ENV === "production") console.warn("[db] WARNING: DATABASE_SSL_INSECURE=1 — TLS certificate is NOT verified");
  if (process.env.NODE_ENV !== "production") console.log(`[db] TLS verify: ${strict ? "strict" : "off (dev)"}`);
  return new Pool({ connectionString: clean, max: 10, idleTimeoutMillis: 30_000, ssl: strict ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false } });
}
export const pool = g.pgPool ?? (g.pgPool = makePool());
export const db = drizzle(pool, { schema });
export * as t from "./schema";