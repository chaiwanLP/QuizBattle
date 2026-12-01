import type { GameState } from './game.types';

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomPlayer {
  id: string;
  nickname: string;
  joinedAt: string;
}

/** Redis-only record: the socket that currently owns the seat is not public. */
export interface StoredPlayer extends RoomPlayer {
  socketId?: string;
}

/** Internal Redis record; contains the host id, so it never leaves the server. */
export interface RoomRecord {
  code: string;
  status: RoomStatus;
  quizId: string;
  quizTitle: string;
  questionCount: number;
  hostId: string;
  hostName: string;
  createdAt: string;
}

/** Public room snapshot sent to hosts and players. */
export interface RoomState {
  code: string;
  status: RoomStatus;
  quizId: string;
  quizTitle: string;
  questionCount: number;
  hostName: string;
  createdAt: string;
  players: RoomPlayer[];
}

/** Machine-readable outcomes, so clients never parse the Thai message. */
export type RoomErrorCode =
  | 'invalid-payload'
  | 'unauthenticated'
  | 'room-not-found'
  | 'player-not-found'
  | 'room-full'
  | 'not-accepting-players'
  | 'not-playing'
  | 'already-answered'
  | 'answer-too-late'
  | 'invalid-option'
  | 'unknown';

export interface RoomFailure {
  ok: false;
  code: RoomErrorCode;
  error: string;
}

export type RoomResult =
  | {
      ok: true;
      playerId: string;
      room: RoomState;
      game: GameState | null;
      answeredOptionId: string | null;
    }
  | RoomFailure;

export type HostRoomResult =
  | { ok: true; room: RoomState; game: GameState | null }
  | RoomFailure;

export type GameStateResult = { ok: true; game: GameState } | RoomFailure;

export type AnswerResult =
  | { ok: true; answered: number; playerCount: number; score: number }
  | RoomFailure;

export type CloseRoomResult = { ok: true } | RoomFailure;
