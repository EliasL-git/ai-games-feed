import { useEffect, useRef } from 'react';
import type { Game } from '../types';

interface Props {
  game: Game;
  running: boolean;
  onScoreChange?: (score: number) => void;
  onGameOver?: () => void;
}

interface GameState {
  players: {
    id: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
    score: number;
    hp: number;
    grounded: boolean;
  }[];
  collectibles: { id: string; x: number; y: number; collected: boolean }[];
  keys: Set<string>;
  gameOver: boolean;
  frame: number;
}

export default function GameCanvas({ game, running, onScoreChange, onGameOver }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const rafRef = useRef<number>(0);

  const { meta, players, obstacles, collectibles, rules } = game;
  const W = meta.canvasWidth || 400;
  const H = meta.canvasHeight || 500;

  const gravity = 0.5;
  const friction = 0.8;
  const moveSpeed = 4;
  const jumpForce = -10;

  useEffect(() => {
    if (!running) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Init state
    const state: GameState = {
      players: players.map(p => ({
        id: p.id,
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        score: p.score ?? 0,
        hp: p.hp ?? 1,
        grounded: false,
      })),
      collectibles: collectibles.map(c => ({
        id: c.id,
        x: c.x,
        y: c.y,
        collected: false,
      })),
      keys: new Set(),
      gameOver: false,
      frame: 0,
    };
    stateRef.current = state;

    const handleKey = (e: KeyboardEvent, pressed: boolean) => {
      if (e.key === ' ') pressed && state.players[0]?.grounded && (state.players[0].vy = jumpForce);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (pressed) state.keys.add(e.key);
      else state.keys.delete(e.key);
    };
    const onDown = (e: KeyboardEvent) => handleKey(e, true);
    const onUp = (e: KeyboardEvent) => handleKey(e, false);
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);

    const gameLoop = () => {
      if (!stateRef.current) return;
      const s = stateRef.current;
      if (s.gameOver) {
        onGameOver?.();
        return;
      }
      s.frame++;

      const p = s.players[0];
      if (p) {
        // Horizontal movement
        if (s.keys.has('ArrowLeft')) p.vx = -moveSpeed;
        else if (s.keys.has('ArrowRight')) p.vx = moveSpeed;
        else p.vx *= friction;

        // Jump (Space handled in key handler)

        // Apply gravity
        p.vy += gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.grounded = false;

        // Obstacle collision (solid platforms)
        for (const obs of obstacles) {
          if (obs.type === 'platform' || obs.type === 'rect') {
            const ox = obs.x, oy = obs.y, ow = obs.width ?? 0, oh = obs.height ?? 0;
            const pr = { x: p.x, y: p.y, w: players[0].width, h: players[0].height };
            if (
              pr.x < ox + ow && pr.x + pr.w > ox &&
              pr.y < oy + oh && pr.y + pr.h > oy
            ) {
              // Resolve from top
              const overlapTop = (oy + oh) - pr.y;
              const overlapBottom = (pr.y + pr.h) - oy;
              const overlapLeft = (ox + ow) - pr.x;
              const overlapRight = (pr.x + pr.w) - ox;

              const minOverlap = Math.min(overlapTop, overlapBottom, overlapLeft, overlapRight);
              if (minOverlap === overlapTop && p.vy >= 0) {
                p.y = oy + oh;
                p.vy = 0;
              } else if (minOverlap === overlapBottom) {
                p.y = oy - pr.h;
                p.vy = 0;
                p.grounded = true;
              } else if (minOverlap === overlapLeft && p.vx >= 0) {
                p.x = ox + ow;
                p.vx = 0;
              } else if (minOverlap === overlapRight) {
                p.x = ox - pr.w;
                p.vx = 0;
              }
            }
          }
        }

        // Gravity bottom boundary
        if (p.y + players[0].height > H) {
          p.y = H - players[0].height;
          p.vy = 0;
          p.grounded = true;
        }
        if (p.x < 0) p.x = 0;
        if (p.x + players[0].width > W) p.x = W - players[0].width;

        // Collectibles
        for (const c of s.collectibles) {
          if (c.collected) continue;
          const collect = collectibles.find(c2 => c2.id === c.id)!;
          const r = collect.radius ?? 10;
          const cx = c.x + r, cy = c.y + r;
          const px = p.x + players[0].width / 2, py = p.y + players[0].height / 2;
          const dx = px - cx, dy = py - cy;
          if (Math.sqrt(dx * dx + dy * dy) < r + players[0].width / 2) {
            c.collected = true;
            p.score += collect.value ?? 1;
            onScoreChange?.(p.score);
          }
        }

        // Game over conditions
        if (rules.gameOverOn?.scoreReaches && p.score >= rules.gameOverOn.scoreReaches) {
          s.gameOver = true;
        }
        if (rules.gameOverOn?.hpReachesZero && p.hp <= 0) {
          s.gameOver = true;
        }
        if (rules.gameOverOn?.allCollectiblesCollected && s.collectibles.every(c => c.collected)) {
          s.gameOver = true;
        }
      }

      // ---- Draw ----
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = meta.backgroundColor || '#0f172a';
      ctx.fillRect(0, 0, W, H);

      // Obstacles
      for (const obs of obstacles) {
        ctx.fillStyle = obs.color || '#475569';
        if (obs.type === 'circle') {
          ctx.beginPath();
          ctx.arc(obs.x, obs.y, obs.radius ?? 20, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(obs.x, obs.y, obs.width ?? 100, obs.height ?? 20);
        }
        // Labels
        if (obs.type === 'hazard') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(obs.x + (obs.width ?? 40) / 2, obs.y + (obs.height ?? 40) / 2, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Collectibles (with pulse animation)
      for (const c of stateRef.current.collectibles) {
        if (c.collected) continue;
        const collect = collectibles.find(c2 => c2.id === c.id)!;
        const r = collect.radius ?? 10;
        const pulse = 1 + Math.sin(s.frame * 0.08) * 0.15;
        ctx.fillStyle = collect.color || '#fbbf24';
        ctx.beginPath();
        ctx.arc(c.x + r, c.y + r, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(c.x + r - 2, c.y + r - 3, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Players
      for (const pl of s.players) {
        const pDef = players.find(p => p.id === pl.id)!;
        ctx.fillStyle = pDef.color || '#3b82f6';
        ctx.fillRect(pl.x, pl.y, players.find(p => p.id === pl.id)!.width, players.find(p => p.id === pl.id)!.height);
        // Eyes
        ctx.fillStyle = '#fff';
        ctx.fillRect(pl.x + 6, pl.y + 6, 6, 6);
        ctx.fillRect(pl.x + players.find(p => p.id === pl.id)!.width - 12, pl.y + 6, 6, 6);
      }

      // HUD
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, W, 32);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`Score: ${s.players[0]?.score ?? 0}`, 12, 22);

      // Game over overlay
      if (s.gameOver) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ff6b35';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🎉 Game Over!', W / 2, H / 2 - 10);
        ctx.fillStyle = '#fff';
        ctx.font = '16px sans-serif';
        ctx.fillText(`Final Score: ${s.players[0]?.score ?? 0}`, W / 2, H / 2 + 30);
        ctx.textAlign = 'start';
      }

      rafRef.current = requestAnimationFrame(gameLoop);
    };

    rafRef.current = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [running, game]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={{
        width: Math.min(W, window.innerWidth - 20),
        height: 'auto',
        aspectRatio: `${W}/${H}`,
        imageRendering: 'pixelated',
        cursor: 'default',
      }}
    />
  );
}
