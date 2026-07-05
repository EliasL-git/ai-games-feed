import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import { z } from "zod";
import { join } from "path";
import { ensureSchema, getAllGames, getGame, insertGame, incrementPlayCount, incrementLikeCount } from "./db.js";

const PORT = process.env.PORT || "3001";
const app = express();
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: CORS_ORIGIN.split(","), credentials: true }));
app.use(express.json({ limit: "1mb" }));

// ---------- Groq game generation ----------
const SYSTEM_PROMPT = `You are a game design AI. You output ONLY a valid JSON object describing a complete 2D arcade game.

OUTPUT THIS EXACT SCHEMA (no markdown, no code fences, no commentary):
{
  "meta": {
    "name": "Catchy Game Title",
    "description": "One-line pitch",
    "tags": ["genre"],
    "canvasWidth": 400,
    "canvasHeight": 500,
    "backgroundColor": "#0f172a"
  },
  "rules": {
    "gameOverOn": { "scoreReaches": 20 },
    "artPrompt": "pixel art style, vibrant colors"
  },
  "players": [{
    "id": "player-1",
    "name": "Hero",
    "color": "#3b82f6",
    "x": 180, "y": 400,
    "width": 28, "height": 32,
    "controls": ["ArrowLeft","ArrowRight"]
  }],
  "obstacles": [
    { "id": "ground", "type": "platform", "x": 0, "y": 470, "width": 400, "height": 30, "color": "#475569" }
  ],
  "collectibles": [
    { "id": "coin-1", "type": "coin", "x": 100, "y": 350, "radius": 10, "color": "#fbbf24", "value": 1 }
  ],
  "goals": []
}

RULES:
- 1 player with arrow keys
- Always have a ground platform at y=470 to y=500
- 3-8 collectibles scattered around
- 1-3 obstacles (platforms, hazards)
- All coordinates must fit inside canvasWidth x canvasHeight
- No copyrighted characters
- Respond with PURE JSON ONLY — no other text`;

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) ||
  "game-" + crypto.randomBytes(3).toString("hex");

app.post("/api/v1/generate", async (req, res) => {
  try {
    const { prompt } = z.object({ prompt: z.string().min(1).max(200) }).parse(req.body);

    if (!GROQ_API_KEY) return res.status(500).json({ error: "GROQ_API_KEY not configured" });

    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_API_KEY}` },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        temperature: 0.85,
        max_tokens: 4096,
        response_format: { type: "json_object" },
      }),
    });

    if (!groqRes.ok) {
      const text = await groqRes.text();
      return res.status(502).json({ error: `Groq API ${groqRes.status}: ${text}` });
    }

    const data = await groqRes.json();
    const content = data.choices?.[0]?.message?.content || "{}";
    let gameData: any;
    try { gameData = JSON.parse(content); } catch {
      return res.status(502).json({ error: "Groq returned invalid JSON", raw: content });
    }

    // Validate & fill defaults
    gameData.meta = {
      name: gameData.meta?.name || "Untitled",
      description: gameData.meta?.description || "An AI-generated game",
      tags: gameData.meta?.tags || [],
      canvasWidth: gameData.meta?.canvasWidth || 400,
      canvasHeight: gameData.meta?.canvasHeight || 500,
      backgroundColor: gameData.meta?.backgroundColor || "#0f172a",
    };
    gameData.rules = gameData.rules || { gameOverOn: { scoreReaches: 20 } };
    gameData.players = (gameData.players || []).map((p: any) => ({
      id: p.id || "player-1",
      name: p.name || "Hero",
      color: p.color || "#3b82f6",
      x: p.x ?? 180,
      y: p.y ?? 400,
      width: p.width || 28,
      height: p.height || 32,
      controls: p.controls || ["ArrowLeft", "ArrowRight"],
      score: 0, hp: 1,
    }));
    gameData.obstacles = (gameData.obstacles || []).map((o: any) => ({
      id: o.id || `obs-${crypto.randomUUID().slice(0,8)}`,
      type: o.type || "platform",
      x: o.x ?? 0, y: o.y ?? 470,
      width: o.width ?? 400, height: o.height ?? 30,
      color: o.color || "#475569",
      moving: o.moving || false,
    }));
    // Ensure ground platform
    if (!gameData.obstacles.some((o: any) => o.y >= 460 && o.type === "platform")) {
      gameData.obstacles.push({
        id: "ground", type: "platform",
        x: 0, y: 470, width: gameData.meta.canvasWidth, height: 30,
        color: "#475569", moving: false,
      });
    }
    gameData.collectibles = (gameData.collectibles || []).map((c: any) => ({
      id: c.id || `coin-${crypto.randomUUID().slice(0,8)}`,
      type: c.type || "coin",
      x: c.x ?? 100, y: c.y ?? 300,
      radius: c.radius || 10,
      color: c.color || "#fbbf24",
      value: c.value || 1,
      respawns: c.respawns || false,
      collected: false,
    }));
    gameData.goals = gameData.goals || [];

    const id = crypto.randomUUID();
    const slug = slugify(prompt) + "-" + Date.now().toString(36);
    const row = await insertGame({
      id, slug, name: gameData.meta.name, data: gameData,
      prompt, model_version: GROQ_MODEL,
    });

    res.status(201).json({ game: row });
  } catch (e: any) {
    if (e instanceof z.ZodError) return res.status(400).json({ error: e.flatten() });
    console.error("[generate]", e);
    res.status(500).json({ error: e.message });
  }
});

// ---------- Games CRUD ----------
app.get("/api/v1/games", async (_req, res) => {
  try {
    const games = await getAllGames();
    res.json({ data: games, total: games.length });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/v1/games/:slugOrId", async (req, res) => {
  try {
    const game = await getGame(req.params.slugOrId);
    if (!game) return res.status(404).json({ error: "Not found" });
    res.json(game);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/v1/games/:slugOrId/play", async (req, res) => {
  try {
    const game = await getGame(req.params.slugOrId);
    if (!game) return res.status(404).json({ error: "Not found" });
    await incrementPlayCount(game.id);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/v1/games/:slugOrId/like", async (req, res) => {
  try {
    const game = await getGame(req.params.slugOrId);
    if (!game) return res.status(404).json({ error: "Not found" });
    await incrementLikeCount(game.id);
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/v1/health", (_req, res) => res.json({ ok: true }));

app.get("/", (_req, res) => res.json({ service: "ai-games-feed", status: "ok" }));

// ---------- Start ----------
async function start() {
  console.log("[start] PORT:", PORT, "DB:", process.env.DATABASE_URL ? "configured" : "SKIPPED");
  try {
    await ensureSchema();
  } catch (e) {
    console.warn("[server] DB init skipped, running in no-storage mode");
  }

  // Serve built frontend in production
  const frontendDist = join(process.cwd(), "frontend/dist");
  app.use(express.static(frontendDist));
  app.get("*", (_req, res) => {
    res.sendFile(join(frontendDist, "index.html"));
  });

  app.listen(Number(PORT), () => {
    console.log(`[ai-games-feed] server running on :${PORT}`);
  });
}
start();
