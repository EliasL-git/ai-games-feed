export interface GameMeta {
  id: string;
  slug: string;
  name: string;
  description: string;
  author?: string;
  tags: string[];
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor: string;
  createdAt?: string;
  playCount: number;
  likeCount: number;
  qualityScore?: number;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  score?: number;
  hp?: number;
  controls?: string[];
  isAI?: boolean;
}

export interface Obstacle {
  id: string;
  type: 'rect' | 'circle' | 'platform' | 'hazard';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  color?: string;
  moving?: boolean;
  path?: { x: number; y: number }[];
  speed?: number;
}

export interface Collectible {
  id: string;
  type: 'coin' | 'gem' | 'powerup' | 'star' | 'orb';
  x: number;
  y: number;
  radius?: number;
  color?: string;
  value?: number;
  respawns?: boolean;
  collected?: boolean;
}

export interface Goal {
  id: string;
  type: 'zone' | 'finish_line' | 'portal' | 'score_target';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  value?: number;
}

export interface GameRules {
  gameOverOn?: {
    scoreReaches?: number;
    timeRunsOut?: number;
    hpReachesZero?: boolean;
    allCollectiblesCollected?: boolean;
  };
  allowMultiplayer?: boolean;
  maxPlayers?: number;
  artPrompt?: string;
}

export interface Game {
  meta: GameMeta;
  rules: GameRules;
  players: Player[];
  obstacles: Obstacle[];
  collectibles: Collectible[];
  goals: Goal[];
}

export interface GameRow {
  id: string;
  slug: string;
  name: string;
  data: Game;
  created_at: string;
  updated_at: string;
  play_count: number;
  like_count: number;
  prompt: string | null;
  model_version: string | null;
}
