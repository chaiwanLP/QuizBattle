/** Every Redis key used by a room lives here, so expiry stays in one place. */
export function roomKey(code: string): string {
  return `room:${code}`;
}

export function playersKey(code: string): string {
  return `room:${code}:players`;
}

/** Hash with the current game phase, question index and timing. */
export function gameKey(code: string): string {
  return `room:${code}:game`;
}

/** JSON array of the quiz questions, including the answer key. */
export function questionsKey(code: string): string {
  return `room:${code}:questions`;
}

/** playerId -> total score. */
export function scoresKey(code: string): string {
  return `room:${code}:scores`;
}

/** playerId -> answer record for one question. */
export function answersKey(code: string, index: number): string {
  return `room:${code}:answers:${index}`;
}
