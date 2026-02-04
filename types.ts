export interface Coordinate {
  x: number;
  y: number;
}

export enum Direction {
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export interface Song {
  id: number;
  title: string;
  artist: string;
  url: string;
  coverColor: string;
}

export type GameStatus = 'IDLE' | 'PLAYING' | 'GAME_OVER' | 'PAUSED';

export interface HighScore {
  name: string;
  score: number;
  date: string;
}