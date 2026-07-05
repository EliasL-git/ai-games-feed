import * as pgLib from "pg";
const Pool = pgLib.Pool;

const DATABASE_URL = process.env.DATABASE_URL;

export let pool: pgLib.Pool | null = null;

export async function ensureSchema() {
  if (!DATABASE_URL) { console.log("[db] No DATABASE_URL, skipping DB init"); return; }
  pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS games (
        id          TEXT PRIMARY KEY,
        slug        TEXT NOT NULL UNIQUE,
        name        TEXT NOT NULL,
        data        JSONB NOT NULL,
        prompt      TEXT,
        model_version TEXT,
        play_count  INTEGER NOT NULL DEFAULT 0,
        like_count  INTEGER NOT NULL DEFAULT 0,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_games_plays ON games (play_count DESC);
    `);
    console.log("[db] Schema ensured");
  } catch (e) {
    console.error("[db] Schema setup failed:", e);
    pool = null;
  }
}

export async function getAllGames() {
  if (!pool) return [];
  const r = await pool.query("SELECT * FROM games ORDER BY created_at DESC");
  return r.rows;
}

export async function getGame(slugOrId: string) {
  if (!pool) return null;
  const r = await pool.query("SELECT * FROM games WHERE slug = $1 OR id = $1 LIMIT 1", [slugOrId]);
  return r.rows[0] || null;
}

export async function insertGame(game: {
  id: string; slug: string; name: string;
  data: any; prompt?: string; model_version?: string;
}) {
  if (!pool) return null;
  const r = await pool.query(
    `INSERT INTO games (id, slug, name, data, prompt, model_version)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [game.id, game.slug, game.name, JSON.stringify(game.data), game.prompt || null, game.model_version || null]
  );
  return r.rows[0];
}

export async function incrementPlayCount(id: string) {
  if (!pool) return;
  await pool.query("UPDATE games SET play_count = play_count + 1, updated_at = NOW() WHERE id = $1", [id]);
}

export async function incrementLikeCount(id: string) {
  if (!pool) return;
  await pool.query("UPDATE games SET like_count = like_count + 1, updated_at = NOW() WHERE id = $1", [id]);
}
