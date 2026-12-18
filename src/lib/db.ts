import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { headers } from "next/headers";
import { connection } from "next/server";
import pg from "pg";
import { getIdentity } from "../../cursor/identity.js";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
// The platform sets CURSOR_APP_ID wherever the app is published, and nowhere else.
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";

type Cache = { dbPool?: pg.Pool; dbLocal?: Promise<PGlite> };
const cache = globalThis as unknown as Cache;

type Stage = "production" | "preview";

function hasDigest(error: unknown): boolean {
  return typeof error === "object" && error !== null && "digest" in error;
}

async function requestStage(): Promise<Stage> {
  try {
    await connection();
    const identity = await getIdentity(await headers());
    if (identity && typeof identity === "object" && "verified" in identity && identity.verified && "stage" in identity && identity.stage === "preview") {
      return "preview";
    }
  } catch (error) {
    if (hasDigest(error)) throw error;
  }
  return "production";
}

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

type Runner = {
  query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
};

let localQueue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = localQueue.then(fn, fn);
  localQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function withRunner<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  const stage = await requestStage();
  const schema = stage === "preview" ? "preview" : "public";
  const run = async (db: Runner) => {
    await db.query("select set_config('search_path', $1, true)", [schema]);
    return fn(async <T = Record<string, unknown>>(text: string, params: unknown[] = []) => {
      const result = await db.query(text, params);
      return result.rows as T[];
    });
  };

  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const result = await run(client);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  const building =
    process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }

  return enqueue(async () => {
    const db = await localDatabase();
    return db.transaction(async (tx) => run(tx));
  });
}

export function transaction<T>(fn: (query: Query) => Promise<T>): Promise<T> {
  return withRunner(fn);
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return transaction(async (query) => query<T>(text, params));
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

async function localDatabase(): Promise<PGlite> {
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return cache.dbLocal;
}

function migrationsDirectory(): string {
  // The file trace keeps migrations/ at the deployment root. That root is
  // process.cwd() on Vercel and for `next start`.
  return path.join(process.cwd(), "migrations");
}

async function migrationFiles(dir: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`SQL migrations directory is not readable: ${dir} (${reason})`);
  }
  const files = entries.filter((file) => file.endsWith(".sql")).sort();
  if (files.length === 0) {
    throw new Error(`No SQL migrations found in ${dir}. Refusing to start an empty in-memory database.`);
  }
  return files;
}

async function startLocal(): Promise<PGlite> {
  // Two processes writing one PGlite folder corrupt it, and production builds run
  // several workers, so production builds and servers get a fresh in-memory database.
  // `undefined` selects PGlite's memory filesystem, so Vercel's read-only
  // function filesystem is never asked to write `.pglite`.
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
    );
    const dir = migrationsDirectory();
    const files = await migrationFiles(dir);
    for (const file of files.filter((name) => !done.has(name))) {
      const migration = await readFile(path.join(dir, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
