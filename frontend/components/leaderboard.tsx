import type { LeaderboardEntry } from "@/lib/types";

const medals = ["🥇", "🥈", "🥉"];

export function Leaderboard({
  entries,
  meId,
  limit,
  emptyText = "ยังไม่มีผู้เล่น",
}: {
  entries: LeaderboardEntry[];
  meId?: string;
  limit?: number;
  emptyText?: string;
}) {
  const shown = typeof limit === "number" ? entries.slice(0, limit) : entries;

  if (shown.length === 0) {
    return <p className="py-4 text-sm text-slate-500">{emptyText}</p>;
  }

  return (
    <ol className="flex flex-col gap-2">
      {shown.map((entry, index) => {
        const isMe = entry.playerId === meId;

        return (
          <li
            key={entry.playerId}
            className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
              isMe
                ? "border-violet-400/40 bg-violet-500/10"
                : "border-white/10 bg-white/[0.03]"
            }`}
          >
            <span className="w-7 shrink-0 text-center text-sm font-bold text-slate-400">
              {medals[index] ?? index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm text-slate-200">
              {entry.nickname}
              {isMe ? (
                <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-violet-300">
                  คุณ
                </span>
              ) : null}
            </span>
            {entry.gained > 0 ? (
              <span className="shrink-0 text-xs font-medium text-emerald-300">
                +{entry.gained}
              </span>
            ) : null}
            <span className="w-14 shrink-0 text-right font-mono text-sm font-bold text-slate-100">
              {entry.score}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
