import {
  calculateGainedPoints,
  countAnswers,
  MAX_CORRECT_POINTS,
  MIN_CORRECT_POINTS,
  rankPlayers,
} from './game.utils';

describe('game helpers', () => {
  const startedAt = 1_000_000;
  const endsAt = startedAt + 20_000;

  it('awards full points for an instant correct answer', () => {
    expect(calculateGainedPoints(true, startedAt, endsAt, startedAt)).toBe(
      MAX_CORRECT_POINTS,
    );
  });

  it('awards half points at the buzzer', () => {
    expect(calculateGainedPoints(true, startedAt, endsAt, endsAt)).toBe(
      MIN_CORRECT_POINTS,
    );
  });

  it('never awards points for a wrong answer', () => {
    expect(calculateGainedPoints(false, startedAt, endsAt, startedAt)).toBe(0);
  });

  it('clamps answers that arrive after the buzzer', () => {
    expect(calculateGainedPoints(true, startedAt, endsAt, endsAt + 5_000)).toBe(
      MIN_CORRECT_POINTS,
    );
  });

  it('ranks by score, then by who joined first', () => {
    const players = [
      { id: 'c', nickname: 'Cat', joinedAt: '2026-01-01T00:00:03.000Z' },
      { id: 'a', nickname: 'Ant', joinedAt: '2026-01-01T00:00:01.000Z' },
      { id: 'b', nickname: 'Bee', joinedAt: '2026-01-01T00:00:02.000Z' },
    ];

    const leaderboard = rankPlayers(
      players,
      new Map([
        ['a', 900],
        ['b', 900],
        ['c', 100],
      ]),
      new Map([['b', 400]]),
    );

    expect(leaderboard.map((entry) => entry.playerId)).toEqual(['a', 'b', 'c']);
    expect(leaderboard[1]).toMatchObject({ score: 900, gained: 400 });
  });

  it('counts answers per option and keeps empty options at zero', () => {
    const counts = countAnswers(
      ['a', 'b', 'c'],
      [{ optionId: 'a' }, { optionId: 'a' }, { optionId: 'c' }],
    );

    expect(counts).toEqual({ a: 2, b: 0, c: 1 });
  });
});
