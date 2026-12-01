import type { LeaderboardEntry } from './game.types';

/** A correct answer is worth 500–1000 points, faster answers score higher. */
export const MIN_CORRECT_POINTS = 500;
export const MAX_CORRECT_POINTS = 1000;

/**
 * Linear decay over the question window: full points when the answer arrives
 * immediately, half points at the buzzer. Wrong answers always score zero.
 */
export function calculateGainedPoints(
  correct: boolean,
  startedAtMs: number,
  endsAtMs: number,
  answeredAtMs: number,
): number {
  if (!correct) return 0;

  const windowMs = endsAtMs - startedAtMs;
  if (windowMs <= 0) return MIN_CORRECT_POINTS;

  const remaining = Math.max(
    0,
    Math.min(1, (endsAtMs - answeredAtMs) / windowMs),
  );

  return Math.round(
    MIN_CORRECT_POINTS + (MAX_CORRECT_POINTS - MIN_CORRECT_POINTS) * remaining,
  );
}

export interface RankedPlayer {
  id: string;
  nickname: string;
  joinedAt: string;
}

/** Highest score first; earlier joiners win ties, so the order is stable. */
export function rankPlayers(
  players: RankedPlayer[],
  scores: ReadonlyMap<string, number>,
  gained: ReadonlyMap<string, number>,
): LeaderboardEntry[] {
  return players
    .map((player) => ({
      playerId: player.id,
      nickname: player.nickname,
      joinedAt: player.joinedAt,
      score: scores.get(player.id) ?? 0,
      gained: gained.get(player.id) ?? 0,
    }))
    .sort(
      (a, b) => b.score - a.score || a.joinedAt.localeCompare(b.joinedAt),
    )
    .map(({ playerId, nickname, score, gained: earned }) => ({
      playerId,
      nickname,
      score,
      gained: earned,
    }));
}

/** Counts answers per option, with every option present (zero included). */
export function countAnswers(
  optionIds: string[],
  answers: Iterable<{ optionId: string }>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const optionId of optionIds) counts[optionId] = 0;

  for (const answer of answers) {
    if (answer.optionId in counts) counts[answer.optionId] += 1;
  }

  return counts;
}
