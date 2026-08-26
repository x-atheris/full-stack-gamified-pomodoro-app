import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import path from "path";
import fs from "fs";
import os from "os";

export const initSchemaSql = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  aura_points INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#8b5cf6',
  goal_minutes INTEGER NOT NULL DEFAULT 150,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium',
  done BOOLEAN NOT NULL DEFAULT false,
  due_date TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocked_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'social',
  icon TEXT NOT NULL DEFAULT 'smartphone',
  color TEXT NOT NULL DEFAULT '#e1306c',
  blocked BOOLEAN NOT NULL DEFAULT true,
  detections INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL,
  mode TEXT NOT NULL DEFAULT 'focus',
  planned_minutes INTEGER NOT NULL,
  actual_minutes INTEGER NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  distractions INTEGER NOT NULL DEFAULT 0,
  aura_earned INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS distraction_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES focus_sessions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'app',
  source TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

export type AuraDatabase = PgliteDatabase<typeof schema> | NodePgDatabase<typeof schema>;

const globalForDb = globalThis as typeof globalThis & {
  __auraDb?: AuraDatabase;
  __auraPgPool?: Pool;
  __auraPgLiteClient?: PGlite;
  __auraInitPromise?: Promise<any>;
};

export async function ensureDbReady() {
  if (globalForDb.__auraPgLiteClient) {
    if (!globalForDb.__auraInitPromise) {
      globalForDb.__auraInitPromise = globalForDb.__auraPgLiteClient.exec(initSchemaSql);
    }
    await globalForDb.__auraInitPromise;
  }
}

function createDbInstance(): AuraDatabase {
  const dbUrl = process.env.DATABASE_URL;
  const isLocalOrMissing =
    !dbUrl ||
    dbUrl.includes("127.0.0.1") ||
    dbUrl.includes("localhost") ||
    dbUrl.startsWith("file:") ||
    dbUrl.startsWith("pglite:");

  if (isLocalOrMissing) {
    if (!globalForDb.__auraPgLiteClient) {
      const isServerless = Boolean(process.env.VERCEL) || Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
      const dbPath = isServerless
        ? path.join(os.tmpdir(), "aura-pglite")
        : path.join(process.cwd(), ".data", "pglite");

      if (!isServerless) {
        const dataDir = path.join(process.cwd(), ".data");
        if (!fs.existsSync(dataDir)) {
          fs.mkdirSync(dataDir, { recursive: true });
        }
      }
      globalForDb.__auraPgLiteClient = new PGlite(dbPath);
    }
    const client = globalForDb.__auraPgLiteClient;
    if (!globalForDb.__auraInitPromise) {
      globalForDb.__auraInitPromise = client.exec(initSchemaSql).catch((err) => {
        console.error("Failed to initialize PGlite schema:", err);
      });
    }
    return drizzlePglite(client, { schema });
  } else {
    if (!globalForDb.__auraPgPool) {
      const isSslNeeded = !dbUrl.includes("localhost") && !dbUrl.includes("127.0.0.1");
      globalForDb.__auraPgPool = new Pool({
        connectionString: dbUrl,
        ssl: isSslNeeded ? { rejectUnauthorized: false } : false,
        max: 10,
      });
    }
    return drizzlePg(globalForDb.__auraPgPool, { schema });
  }
}

export const db = globalForDb.__auraDb ?? createDbInstance();

if (process.env.NODE_ENV !== "production") {
  globalForDb.__auraDb = db;
}
