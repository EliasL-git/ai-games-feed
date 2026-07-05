import { useState, useCallback } from 'react';
import type { GameRow } from '../types';
import GameCanvas from './GameCanvas';
import { playGame, likeGame } from '../api';

interface Props {
  game: GameRow;
  isActive: boolean;
}

export default function GameCard({ game, isActive }: Props) {
  const [running, setRunning] = useState(isActive);
  const [score, setScore] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(game.like_count ?? 0);
  const [gameOver, setGameOver] = useState(false);

  const gameData = typeof game.data === 'string' ? JSON.parse(game.data) : game.data;

  const handlePlay = useCallback(async () => {
    setRunning(true);
    setGameOver(false);
    setScore(0);
    try { await playGame(game.slug); } catch {}
  }, [game.slug]);

  const handleLike = useCallback(async () => {
    if (liked) return;
    setLiked(true);
    setLikeCount(prev => prev + 1);
    try { await likeGame(game.slug); } catch {}
  }, [game.slug, liked]);

  const handleGameOver = useCallback(() => {
    setRunning(false);
    setGameOver(true);
  }, []);

  // Auto-play when active
  if (isActive && !running && !gameOver) {
    setRunning(true);
  }

  return (
    <div className="game-card">
      <div className="canvas-wrapper">
        <GameCanvas
          game={gameData}
          running={isActive && running}
          onScoreChange={setScore}
          onGameOver={handleGameOver}
        />
        <div className="game-stats">
          <span>▶ {game.play_count}</span>
          <span>❤ {likeCount}</span>
        </div>
        <div className="game-info">
          <h2>{gameData.meta.name || game.name}</h2>
          <p>{gameData.meta.description || `"${game.prompt || 'AI Generated'}"`}</p>
        </div>
      </div>
      <div className="action-bar">
        <button onClick={handlePlay}>▶ Play</button>
        <button onClick={handleLike} className={liked ? 'liked' : ''}>
          {liked ? '❤ Liked' : '♡ Like'}
        </button>
      </div>
    </div>
  );
}
