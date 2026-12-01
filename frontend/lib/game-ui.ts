/** Six friendly tones for the answer buttons, used in option order. */
export const optionTones = [
  {
    card: "border-rose-400/30 bg-rose-500/10 hover:border-rose-300/60 hover:bg-rose-500/20",
    badge: "bg-rose-500/25 text-rose-100",
  },
  {
    card: "border-sky-400/30 bg-sky-500/10 hover:border-sky-300/60 hover:bg-sky-500/20",
    badge: "bg-sky-500/25 text-sky-100",
  },
  {
    card: "border-amber-400/30 bg-amber-500/10 hover:border-amber-300/60 hover:bg-amber-500/20",
    badge: "bg-amber-500/25 text-amber-100",
  },
  {
    card: "border-emerald-400/30 bg-emerald-500/10 hover:border-emerald-300/60 hover:bg-emerald-500/20",
    badge: "bg-emerald-500/25 text-emerald-100",
  },
  {
    card: "border-violet-400/30 bg-violet-500/10 hover:border-violet-300/60 hover:bg-violet-500/20",
    badge: "bg-violet-500/25 text-violet-100",
  },
  {
    card: "border-fuchsia-400/30 bg-fuchsia-500/10 hover:border-fuchsia-300/60 hover:bg-fuchsia-500/20",
    badge: "bg-fuchsia-500/25 text-fuchsia-100",
  },
] as const;

export function optionTone(index: number) {
  return optionTones[index % optionTones.length];
}

/** 12500 -> "13" (seconds, rounded up so 0 is shown only at the buzzer). */
export function countdownSeconds(ms: number): number {
  return Math.ceil(ms / 1000);
}

/** Green when a result option is the answer, grey otherwise. */
export function resultOptionClass(correct: boolean): string {
  return correct
    ? "border-emerald-400/60 bg-emerald-500/15"
    : "border-white/10 bg-white/[0.03] opacity-70";
}
