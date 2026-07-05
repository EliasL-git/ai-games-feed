import { useEffect, useState, useRef, useCallback } from 'react';
import { getGames, generateGame } from './api';
import type { GameRow } from './types';
import GameCard from './components/GameCard';
import CreateGame from './components/CreateGame';
import './styles/feed.css';

export default function App() {
  const [games, setGames] = useState<GameRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);

  const loadGames = useCallback(async () => {
    try {
      const data = await getGames();
      setGames(data.data ?? []);
    } catch (e) {
      console.error('load games:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadGames(); }, [loadGames]);

  const handleGenerate = async (prompt: string) => {
    setGenerating(true);
    try {
      const result = await generateGame(prompt);
      if (result?.game) {
        setGames(prev => [result.game, ...prev]);
        setTimeout(() => {
          feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          setActiveIndex(0);
        }, 100);
      }
    } catch (e: any) {
      alert(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleScroll = useCallback(() => {
    if (!feedRef.current) return;
    const idx = Math.round(feedRef.current.scrollTop / feedRef.current.clientHeight);
    setActiveIndex(idx);
  }, []);

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Loading feed...</p>
      </div>
    );
  }

  return (
    <div className="app">
      <CreateGame onGenerate={handleGenerate} disabled={generating} />
      <div className="feed" ref={feedRef} onScroll={handleScroll}>
        {games.map((game, i) => (
          <GameCard
            key={game.id}
            game={game}
            isActive={i === activeIndex}
          />
        ))}
        {games.length === 0 && (
          <div className="empty-state">
            <h2>No games yet</h2>
            <p>Type a prompt below to generate your first AI game!</p>
          </div>
        )}
      </div>
    </div>
  );
}
