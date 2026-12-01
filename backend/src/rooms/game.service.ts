import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import {
  calculateGainedPoints,
  countAnswers,
  rankPlayers,
} from './game.utils';
import type {
  AnswerRecord,
  GameProgress,
  GameQuestion,
  GameResult,
  GameState,
  StoredGame,
  StoredQuestion,
} from './game.types';
import { ROOM_TTL_SECONDS } from './rooms.constants';
import {
  answersKey,
  gameKey,
  playersKey,
  questionsKey,
  scoresKey,
} from './rooms.keys';
import { RoomsService } from './rooms.service';
import type { RoomPlayer, RoomRecord } from './rooms.types';

function parseGame(data: Record<string, string>): StoredGame | null {
  const index = Number(data.index);
  const status = data.status;

  if (
    (status !== 'question' && status !== 'result' && status !== 'finished') ||
    !Number.isInteger(index) ||
    index < 0 ||
    !data.startedAt ||
    !data.endsAt
  ) {
    return null;
  }

  return {
    status,
    index,
    startedAt: data.startedAt,
    endsAt: data.endsAt,
  };
}

function parseQuestions(raw: string | null): StoredQuestion[] | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed as StoredQuestion[];
  } catch {
    return null;
  }
}

function parseAnswer(raw: string): AnswerRecord | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AnswerRecord>;
    if (typeof parsed.optionId !== 'string') return null;

    return {
      optionId: parsed.optionId,
      correct: parsed.correct === true,
      gained: typeof parsed.gained === 'number' ? parsed.gained : 0,
      answeredAt:
        typeof parsed.answeredAt === 'string' ? parsed.answeredAt : '',
    };
  } catch {
    return null;
  }
}

/** Hides the answer key and the internal timing fields the UI does not need. */
function toPublicQuestion(
  question: StoredQuestion,
  game: StoredGame,
  total: number,
): GameQuestion {
  return {
    id: question.id,
    text: question.text,
    index: game.index,
    total,
    timeLimitSec: question.timeLimitSec,
    startedAt: game.startedAt,
    endsAt: game.endsAt,
    options: question.options.map(({ id, text }) => ({ id, text })),
  };
}

@Injectable()
export class GameService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly rooms: RoomsService,
  ) {}

  /**
   * Loads the quiz into Redis and opens the first question. Calling it again
   * while a game is running is a no-op, which makes double clicks harmless.
   */
  async start(code: string, hostId: string): Promise<GameState> {
    await this.requireOwned(code, hostId);

    const existing = await this.buildState(code);
    if (existing) return existing;

    const record = await this.rooms.getRecord(code);
    if (!record) throw new NotFoundException('Room not found');

    const quiz = await this.prisma.quiz.findFirst({
      where: { id: record.quizId, ownerId: hostId },
      select: {
        questions: {
          orderBy: { position: 'asc' },
          select: {
            id: true,
            text: true,
            timeLimitSec: true,
            options: {
              orderBy: { position: 'asc' },
              select: { id: true, text: true, isCorrect: true },
            },
          },
        },
      },
    });

    if (!quiz || quiz.questions.length === 0) {
      throw new BadRequestException('Quiz has no questions');
    }

    const questions: StoredQuestion[] = quiz.questions.map((question) => ({
      id: question.id,
      text: question.text,
      timeLimitSec: question.timeLimitSec,
      options: question.options,
    }));

    const startedAtMs = Date.now();
    const startedAt = new Date(startedAtMs).toISOString();
    const endsAt = new Date(
      startedAtMs + questions[0].timeLimitSec * 1000,
    ).toISOString();

    const multi = this.redis.connection.multi();
    multi.del(gameKey(code), questionsKey(code), scoresKey(code));
    for (let index = 0; index < questions.length; index++) {
      multi.del(answersKey(code, index));
    }
    multi.set(questionsKey(code), JSON.stringify(questions), 'EX', ROOM_TTL_SECONDS);
    multi.hset(gameKey(code), {
      status: 'question',
      index: '0',
      startedAt,
      endsAt,
    });
    multi.expire(gameKey(code), ROOM_TTL_SECONDS);
    multi.expire(scoresKey(code), ROOM_TTL_SECONDS);
    await multi.exec();

    await this.rooms.setStatus(code, 'playing');

    const state = await this.buildState(code);
    if (!state) throw new NotFoundException('Game not found');
    return state;
  }

  async getState(code: string): Promise<GameState | null> {
    return this.buildState(code);
  }

  /** The option a player picked for the current question, for reconnects. */
  async getPlayerAnswer(
    code: string,
    playerId: string,
  ): Promise<string | null> {
    const game = await this.readGame(code);
    if (!game || game.status === 'finished') return null;

    const raw = await this.redis.connection.hget(
      answersKey(code, game.index),
      playerId,
    );
    if (!raw) return null;
    return parseAnswer(raw)?.optionId ?? null;
  }

  /**
   * Records one answer. HSETNX makes the "answer only once" rule atomic even
   * when two packets arrive at the same time.
   */
  async submitAnswer(
    code: string,
    playerId: string,
    optionId: string,
  ): Promise<GameProgress & { score: number }> {
    const game = await this.readGame(code);
    const questions = await this.readQuestions(code);
    if (!game || !questions || !questions[game.index]) {
      throw new NotFoundException('Game not found');
    }
    if (game.status !== 'question') {
      throw new BadRequestException('Question is not open');
    }

    const question = questions[game.index];
    const option = question.options.find((item) => item.id === optionId);
    if (!option) {
      throw new BadRequestException('Invalid option');
    }

    const player = await this.rooms.getPlayer(code, playerId);
    if (!player) {
      throw new BadRequestException('Player not found');
    }

    const startedAtMs = Date.parse(game.startedAt);
    const endsAtMs = Date.parse(game.endsAt);
    const answeredAtMs = Date.now();
    if (!Number.isFinite(startedAtMs) || !Number.isFinite(endsAtMs)) {
      throw new BadRequestException('Question is not open');
    }
    if (answeredAtMs > endsAtMs) {
      throw new BadRequestException('Answer is too late');
    }

    const gained = calculateGainedPoints(
      option.isCorrect,
      startedAtMs,
      endsAtMs,
      answeredAtMs,
    );
    const answer: AnswerRecord = {
      optionId,
      correct: option.isCorrect,
      gained,
      answeredAt: new Date(answeredAtMs).toISOString(),
    };

    const created = await this.redis.connection.hsetnx(
      answersKey(code, game.index),
      playerId,
      JSON.stringify(answer),
    );
    if (created !== 1) {
      throw new BadRequestException('Already answered');
    }

    const score =
      gained > 0
        ? await this.redis.connection.hincrby(
            scoresKey(code),
            playerId,
            gained,
          )
        : Number(
            (await this.redis.connection.hget(scoresKey(code), playerId)) ?? 0,
          );

    const [answered, playerCount] = await Promise.all([
      this.redis.connection.hlen(answersKey(code, game.index)),
      this.redis.connection.hlen(playersKey(code)),
    ]);

    await this.touchGame(code, game.index);

    return { answered, playerCount, score };
  }

  /** Closes the current question and reveals the answer. */
  async reveal(code: string): Promise<GameState | null> {
    const game = await this.readGame(code);
    if (!game) return null;

    if (game.status === 'question') {
      await this.redis.connection.hset(gameKey(code), 'status', 'result');
      await this.touchGame(code, game.index);
    }

    return this.buildState(code);
  }

  /**
   * Host-driven pacing: "reveal now" while a question is open, "next question"
   * on a result, and the final standings after the last question.
   */
  async advance(code: string, hostId: string): Promise<GameState> {
    await this.requireOwned(code, hostId);

    const game = await this.readGame(code);
    const questions = await this.readQuestions(code);
    if (!game || !questions) {
      throw new NotFoundException('Game not found');
    }

    if (game.status === 'question') {
      const revealed = await this.reveal(code);
      if (!revealed) throw new NotFoundException('Game not found');
      return revealed;
    }

    if (game.status === 'finished') {
      const state = await this.buildState(code);
      if (!state) throw new NotFoundException('Game not found');
      return state;
    }

    const nextIndex = game.index + 1;
    if (nextIndex >= questions.length) {
      return this.finish(code);
    }

    const startedAtMs = Date.now();
    await this.redis.connection.hset(gameKey(code), {
      status: 'question',
      index: String(nextIndex),
      startedAt: new Date(startedAtMs).toISOString(),
      endsAt: new Date(
        startedAtMs + questions[nextIndex].timeLimitSec * 1000,
      ).toISOString(),
    });
    await this.touchGame(code, nextIndex);

    const state = await this.buildState(code);
    if (!state) throw new NotFoundException('Game not found');
    return state;
  }

  /** Deletes the game keys when the host closes the room. */
  async clear(code: string): Promise<void> {
    const record = await this.rooms.getRecord(code);
    if (!record) return;

    // The quiz may have been edited after the room was created, so prefer the
    // question count copied into Redis at game start.
    const questions = await this.readQuestions(code);
    const questionCount = questions?.length ?? record.questionCount;

    const multi = this.redis.connection.multi();
    multi.del(gameKey(code), questionsKey(code), scoresKey(code));
    for (let index = 0; index < questionCount; index++) {
      multi.del(answersKey(code, index));
    }
    await multi.exec();
  }

  private async finish(code: string): Promise<GameState> {
    const game = await this.readGame(code);
    if (!game) throw new NotFoundException('Game not found');

    await this.redis.connection.hset(gameKey(code), 'status', 'finished');
    await this.rooms.setStatus(code, 'finished');
    await this.touchGame(code, game.index);

    const state = await this.buildState(code);
    if (!state) throw new NotFoundException('Game not found');
    return state;
  }

  private async buildState(code: string): Promise<GameState | null> {
    const game = await this.readGame(code);
    const questions = await this.readQuestions(code);
    if (!game || !questions || !questions[game.index]) return null;

    // If the in-memory timer was lost (e.g. the server restarted), reading the
    // game after the buzzer closes the question instead of leaving it stuck.
    const endsAtMs = Date.parse(game.endsAt);
    if (
      game.status === 'question' &&
      Number.isFinite(endsAtMs) &&
      Date.now() > endsAtMs
    ) {
      await this.redis.connection.hset(gameKey(code), 'status', 'result');
      await this.touchGame(code, game.index);
      return this.buildState(code);
    }

    const players = await this.rooms.listPlayers(code);
    const playerCount = players.length;

    if (game.status === 'finished') {
      return {
        status: 'finished',
        question: null,
        result: null,
        leaderboard: rankPlayers(players, await this.readScores(code), new Map()),
        playerCount,
        answered: 0,
      };
    }

    const question = questions[game.index];
    const answers = await this.readAnswers(code, game.index);
    const state: GameState = {
      status: game.status,
      question: toPublicQuestion(question, game, questions.length),
      result: null,
      leaderboard: null,
      playerCount,
      answered: answers.size,
    };

    if (game.status === 'result') {
      state.result = await this.buildResult(
        code,
        question,
        answers,
        players,
      );
    }

    return state;
  }

  private async buildResult(
    code: string,
    question: StoredQuestion,
    answers: Map<string, AnswerRecord>,
    players: RoomPlayer[],
  ): Promise<GameResult> {
    const gained = new Map<string, number>();
    for (const [playerId, answer] of answers) {
      gained.set(playerId, answer.gained);
    }

    return {
      correctOptionId:
        question.options.find((option) => option.isCorrect)?.id ?? '',
      counts: countAnswers(
        question.options.map((option) => option.id),
        answers.values(),
      ),
      answered: answers.size,
      leaderboard: rankPlayers(
        players,
        await this.readScores(code),
        gained,
      ),
    };
  }

  private async readGame(code: string): Promise<StoredGame | null> {
    const data = await this.redis.connection.hgetall(gameKey(code));
    return parseGame(data);
  }

  private async readQuestions(code: string): Promise<StoredQuestion[] | null> {
    return parseQuestions(
      await this.redis.connection.get(questionsKey(code)),
    );
  }

  private async readScores(code: string): Promise<Map<string, number>> {
    const data = await this.redis.connection.hgetall(scoresKey(code));
    return new Map(
      Object.entries(data).map(([playerId, score]) => [
        playerId,
        Number(score) || 0,
      ]),
    );
  }

  private async readAnswers(
    code: string,
    index: number,
  ): Promise<Map<string, AnswerRecord>> {
    const data = await this.redis.connection.hgetall(answersKey(code, index));
    const answers = new Map<string, AnswerRecord>();

    for (const [playerId, raw] of Object.entries(data)) {
      const answer = parseAnswer(raw);
      if (answer) answers.set(playerId, answer);
    }

    return answers;
  }

  private async touchGame(code: string, index: number): Promise<void> {
    await this.redis.connection
      .multi()
      .expire(gameKey(code), ROOM_TTL_SECONDS)
      .expire(questionsKey(code), ROOM_TTL_SECONDS)
      .expire(scoresKey(code), ROOM_TTL_SECONDS)
      .expire(answersKey(code, index), ROOM_TTL_SECONDS)
      .exec();
    await this.rooms.touch(code);
  }

  private async requireOwned(
    code: string,
    hostId: string,
  ): Promise<RoomRecord> {
    const record = await this.rooms.getRecord(code);
    if (!record || record.hostId !== hostId) {
      throw new NotFoundException('Room not found');
    }
    return record;
  }
}
