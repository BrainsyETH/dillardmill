import { Pool, type PoolClient } from "pg";
import { connectionConfig } from "./connection.mjs";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
/** A query that runs when it is awaited, or as part of a transaction. */
export interface Query extends PromiseLike<Row[]> {
  text: string;
  values: unknown[];
}
export interface Database {
  (strings: TemplateStringsArray, ...values: unknown[]): Query;
  /** All of the queries, in order, or none of them. */
  transaction(queries: Query[]): Promise<Row[][]>;
}

let pool: Pool | undefined;
function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("Database is not configured.");
  if (!pool) {
    pool = new Pool({
      ...connectionConfig(process.env.DATABASE_URL),
      // Each server instance keeps few connections, and drops idle ones
      // before they go stale while the instance sleeps.
      max: 3,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    // An idle connection closed by the server is replaced on the next query.
    pool.on("error", (error) => console.error("Database connection closed:", error.message));
  }
  return pool;
}

// Queries are never named, so they work through Supabase's transaction pooler.
async function run(on: Pool | PoolClient, query: Query): Promise<Row[]> {
  return (await on.query(query.text, query.values)).rows;
}

function tag(strings: TemplateStringsArray, ...values: unknown[]): Query {
  const query: Query = {
    text: strings.reduce((text, part, i) => text + "$" + i + part),
    values,
    then: (resolve, reject) =>
      // Start inside a promise, so a missing setting rejects like any failure.
      Promise.resolve().then(() => run(getPool(), query)).then(resolve, reject),
  };
  return query;
}

async function transaction(queries: Query[]): Promise<Row[][]> {
  const client = await getPool().connect();
  let broken = false;
  try {
    await client.query("BEGIN");
    const results: Row[][] = [];
    for (const query of queries) results.push(await run(client, query));
    await client.query("COMMIT");
    return results;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
      broken = true;
    });
    throw error;
  } finally {
    client.release(broken);
  }
}

// Importing public pages must not open a connection or require a credential.
export const sql: Database = Object.assign(tag, { transaction });
