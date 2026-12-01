export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { questions: number };
}

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
  position: number;
}

export interface QuizQuestion {
  id: string;
  text: string;
  timeLimitSec: number;
  position: number;
  options: QuizOption[];
}

export interface QuizDetail extends QuizSummary {
  questions: QuizQuestion[];
}

/** Question shape accepted by POST /quizzes and PUT /quizzes/:id/questions. */
export interface QuestionInput {
  text: string;
  timeLimitSec: number;
  options: { text: string; isCorrect: boolean }[];
}

export interface RoomPlayer {
  id: string;
  nickname: string;
  joinedAt: string;
}

export type RoomStatus = "lobby" | "playing" | "finished";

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

export type GameStatus = "question" | "result" | "finished";

export interface GameOption {
  id: string;
  text: string;
}

export interface GameQuestion {
  id: string;
  text: string;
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
  counts: Record<string, number>;
  answered: number;
  leaderboard: LeaderboardEntry[];
}

export interface GameState {
  status: GameStatus;
  question: GameQuestion | null;
  result: GameResult | null;
  leaderboard: LeaderboardEntry[] | null;
  playerCount: number;
  answered: number;
}
