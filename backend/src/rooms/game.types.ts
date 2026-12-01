/** Game phases: a question is open, its answer is revealed, or the game is over. */
export type GameStatus = 'question' | 'result' | 'finished';

export interface GameOption {
  id: string;
  text: string;
}

/** Public question: never contains which option is correct. */
export interface GameQuestion {
  id: string;
  text: string;
  /** 0-based position, so the UI can show `index + 1` of `total`. */
  index: number;
  total: number;
  timeLimitSec: number;
  startedAt: string;
  endsAt: string;
  options: GameOption[];
}

export interface LeaderboardEntry {
  playerId: string;
  nickname: string;
  score: number;
  /** Points earned from the question that was just revealed. */
  gained: number;
}

export interface GameResult {
  correctOptionId: string;
  /** Answers per option id, for the result chart. */
  counts: Record<string, number>;
  answered: number;
  leaderboard: LeaderboardEntry[];
}

export interface GameState {
  status: GameStatus;
  /** Present while a question is open and while its result is shown. */
  question: GameQuestion | null;
  result: GameResult | null;
  /** Final standings, only once the game is finished. */
  leaderboard: LeaderboardEntry[] | null;
  playerCount: number;
  /** Players who answered the current question. */
  answered: number;
}

export interface GameProgress {
  answered: number;
  playerCount: number;
}

/** Internal Redis record, including the answer key. */
export interface StoredQuestion {
  id: string;
  text: string;
  timeLimitSec: number;
  options: { id: string; text: string; isCorrect: boolean }[];
}

export interface AnswerRecord {
  optionId: string;
  correct: boolean;
  gained: number;
  answeredAt: string;
}

/** Internal Redis fields for the running game. */
export interface StoredGame {
  status: GameStatus;
  /** 0-based index of the current (or last) question. */
  index: number;
  startedAt: string;
  endsAt: string;
}
