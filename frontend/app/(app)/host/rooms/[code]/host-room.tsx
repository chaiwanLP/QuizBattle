"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Leaderboard } from "@/components/leaderboard";
import { Spinner } from "@/components/spinner";
import {
  countdownSeconds,
  optionTone,
  resultOptionClass,
} from "@/lib/game-ui";
import { createRoomSocket, type GameSocket } from "@/lib/socket";
import type { GameState, RoomState } from "@/lib/types";
import { useCountdown } from "@/lib/use-countdown";
import {
  cardClass,
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/lib/ui";

type Status = "connecting" | "ready" | "error" | "closed";
type Copied = "code" | "link" | null;

export default function HostRoom() {
  const params = useParams<{ code: string }>();
  const code = params.code;

  const [status, setStatus] = useState<Status>("connecting");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState<Copied>(null);
  const [closing, setClosing] = useState(false);
  const [starting, setStarting] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  const socketRef = useRef<GameSocket | null>(null);

  useEffect(() => {
    const socket = createRoomSocket();
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("host:join", { code }, (result) => {
        if (!result.ok) {
          setStatus("error");
          setError(result.error);
          return;
        }

        setRoom(result.room);
        setGame(result.game);
        setStatus("ready");
        setError(null);
      });
    });

    socket.on("disconnect", () => setConnected(false));

    socket.on("room:state", (next) => {
      setRoom(next);
      setStatus("ready");
      setError(null);
    });

    socket.on("game:state", (next) => {
      setGame(next);
      setStarting(false);
      setAdvancing(false);
      setStatus("ready");
      setRoom((current) =>
        current
          ? {
              ...current,
              status: next.status === "finished" ? "finished" : "playing",
            }
          : current,
      );
    });

    socket.on("game:progress", (progress) => {
      setGame((current) =>
        current
          ? {
              ...current,
              answered: progress.answered,
              playerCount: progress.playerCount,
            }
          : current,
      );
    });

    socket.on("room:closed", () => {
      setStatus("closed");
      setRoom(null);
      setGame(null);
      socket.disconnect();
    });

    socket.on("connect_error", () => {
      setConnected(false);
      // The lobby survives reconnects, so only the first failure is fatal.
      setStatus((current) => (current === "ready" ? current : "error"));
      setError((current) => current ?? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code]);

  async function copy(kind: Exclude<Copied, null>) {
    const text =
      kind === "code"
        ? code
        : `${window.location.origin}/join?code=${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("คัดลอกไม่สำเร็จ กรุณาคัดลอกด้วยตัวเอง");
    }
  }

  function handleClose() {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError("การเชื่อมต่อขาดหาย กรุณารอสักครู่แล้วลองใหม่");
      return;
    }

    if (!window.confirm("ปิดห้องนี้และให้ผู้เล่นทุกคนออกหรือไม่?")) return;

    setClosing(true);
    setError(null);
    socket.emit("host:close", { code }, (result) => {
      if (result.ok) {
        setStatus("closed");
        setRoom(null);
        setGame(null);
        socket.disconnect();
        return;
      }

      setClosing(false);
      setError(result.error);
    });
  }

  function startGame() {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError("การเชื่อมต่อขาดหาย กรุณารอสักครู่แล้วลองใหม่");
      return;
    }

    setStarting(true);
    setError(null);
    socket.emit("host:start", { code }, (result) => {
      setStarting(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setGame(result.game);
    });
  }

  function nextQuestion() {
    const socket = socketRef.current;
    if (!socket?.connected) {
      setError("การเชื่อมต่อขาดหาย กรุณารอสักครู่แล้วลองใหม่");
      return;
    }

    setAdvancing(true);
    setError(null);
    socket.emit("host:next", { code }, (result) => {
      setAdvancing(false);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setGame(result.game);
    });
  }

  if (status === "error") {
    return (
      <div className={`${cardClass} mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-14 text-center`}>
        <span className="text-4xl">🚫</span>
        <h1 className="text-xl font-bold text-slate-50">เปิดห้องนี้ไม่ได้</h1>
        <p className="text-sm text-slate-400">
          {error ?? "ห้องนี้อาจถูกปิดหรือหมดอายุแล้ว"}
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            className={secondaryButtonClass}
            onClick={() => window.location.reload()}
          >
            ลองใหม่
          </button>
          <Link href="/dashboard" className={primaryButtonClass}>
            กลับไปคลังควิซ
          </Link>
        </div>
      </div>
    );
  }

  if (status === "closed") {
    return (
      <div className={`${cardClass} mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-14 text-center`}>
        <span className="text-4xl">✅</span>
        <h1 className="text-xl font-bold text-slate-50">ปิดห้องแล้ว</h1>
        <p className="text-sm text-slate-400">
          ผู้เล่นทุกคนออกจากห้องนี้แล้ว เปิดห้องใหม่ได้ทุกเมื่อจากคลังควิซ
        </p>
        <Link href="/dashboard" className={`${primaryButtonClass} mt-2`}>
          กลับไปคลังควิซ
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex items-center justify-center gap-3 py-24 text-sm text-slate-400">
        <Spinner className="size-5 text-violet-400" />
        กำลังเปิดห้อง…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-sm text-slate-400">
          <Link href="/dashboard" className="transition hover:text-slate-100">
            คลังควิซ
          </Link>
          <span aria-hidden>›</span>
          <span className="truncate text-slate-200">{room.quizTitle}</span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
              connected
                ? "bg-emerald-500/10 text-emerald-300"
                : "bg-amber-500/10 text-amber-300"
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                connected ? "animate-pulse bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {connected ? "เชื่อมต่อแล้ว" : "กำลังเชื่อมต่อใหม่…"}
          </span>
          <button
            type="button"
            className={`${dangerButtonClass} px-3 py-1.5 text-xs`}
            onClick={handleClose}
            disabled={closing}
          >
            {closing ? <Spinner className="size-3.5" /> : null}
            ปิดห้อง
          </button>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </p>
      ) : null}

      {game === null ? (
        <LobbyView
          room={room}
          copied={copied}
          starting={starting}
          onCopy={copy}
          onStart={startGame}
        />
      ) : game.status === "question" ? (
        <HostQuestionView
          game={game}
          advancing={advancing}
          onNext={nextQuestion}
        />
      ) : game.status === "result" ? (
        <HostResultView
          game={game}
          advancing={advancing}
          onNext={nextQuestion}
        />
      ) : (
        <HostFinishedView game={game} />
      )}
    </div>
  );
}

function LobbyView({
  room,
  copied,
  starting,
  onCopy,
  onStart,
}: {
  room: RoomState;
  copied: Copied;
  starting: boolean;
  onCopy: (kind: Exclude<Copied, null>) => void;
  onStart: () => void;
}) {
  const hasPlayers = room.players.length > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className={`${cardClass} flex flex-col p-6 sm:p-8`}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-400">
          Live lobby
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-50">
          {room.quizTitle}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {room.questionCount} คำถาม · โฮสต์ {room.hostName}
        </p>

        <div className="mt-6 rounded-2xl border border-violet-400/20 bg-violet-500/10 p-5 text-center">
          <p className="text-xs uppercase tracking-[0.2em] text-violet-300">
            โค้ดห้อง
          </p>
          <p className="mt-1 font-mono text-5xl font-black tracking-[0.25em] text-slate-50">
            {room.code}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            ให้ผู้เล่นเปิดหน้า /join แล้วกรอกโค้ดนี้
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              className={`${primaryButtonClass} px-3 py-1.5 text-xs`}
              onClick={() => onCopy("code")}
            >
              {copied === "code" ? "คัดลอกแล้ว ✓" : "คัดลอกโค้ด"}
            </button>
            <button
              type="button"
              className={`${secondaryButtonClass} px-3 py-1.5 text-xs`}
              onClick={() => onCopy("link")}
            >
              {copied === "link" ? "คัดลอกแล้ว ✓" : "คัดลอกลิงก์เชิญ"}
            </button>
          </div>
          <a
            href={`/join?code=${room.code}`}
            target="_blank"
            rel="noreferrer"
            className={`${secondaryButtonClass} mt-2 px-3 py-1.5 text-xs`}
          >
            เปิดหน้าเล่นในแท็บใหม่ ↗
          </a>
        </div>

        <button
          type="button"
          className={`${primaryButtonClass} mt-6 h-11`}
          onClick={onStart}
          disabled={starting || !hasPlayers}
        >
          {starting ? <Spinner className="size-4" /> : null}
          {hasPlayers ? "เริ่มเกม" : "รอผู้เล่นอย่างน้อย 1 คน"}
        </button>
        <p className="mt-3 text-center text-xs text-slate-500">
          เริ่มแล้วผู้เล่นใหม่จะเข้าห้องนี้ไม่ได้
        </p>
      </section>

      <section className={`${cardClass} flex flex-col p-5 sm:p-6`}>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            ผู้เล่นในห้อง
          </h2>
          <span className="rounded-full bg-violet-500/10 px-2.5 py-1 text-xs font-medium text-violet-300">
            {room.players.length} คน
          </span>
        </div>

        {room.players.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center">
            <span className="text-3xl">👋</span>
            <p className="text-sm text-slate-400">
              ยังไม่มีผู้เล่น — แชร์โค้ดห้องให้เพื่อนได้เลย
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid content-start gap-2 sm:grid-cols-2">
            {room.players.map((player, index) => (
              <li
                key={player.id}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-xs font-bold text-violet-300">
                  {index + 1}
                </span>
                <span className="truncate text-sm text-slate-200">
                  {player.nickname}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HostQuestionView({
  game,
  advancing,
  onNext,
}: {
  game: GameState;
  advancing: boolean;
  onNext: () => void;
}) {
  const question = game.question;
  const remaining = useCountdown(question?.endsAt);
  if (!question) return null;

  const seconds = countdownSeconds(remaining);
  const ratio = Math.max(
    0,
    Math.min(1, remaining / (question.timeLimitSec * 1000)),
  );

  return (
    <section className={`${cardClass} p-5 sm:p-8`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300">
          ข้อ {question.index + 1} / {question.total}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">
            ตอบแล้ว {game.answered}/{game.playerCount} คน
          </span>
          <span
            className={`font-mono text-2xl font-black tabular-nums ${
              seconds <= 5 && remaining > 0
                ? "text-rose-300"
                : "text-slate-100"
            }`}
          >
            {seconds}
            <span className="ml-1 text-xs font-medium text-slate-500">วิ</span>
          </span>
        </div>
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ${
            seconds <= 5 ? "bg-rose-400" : "bg-violet-500"
          }`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>

      <h1 className="mt-6 text-xl font-bold leading-snug text-slate-50 sm:text-2xl">
        {question.text}
      </h1>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const tone = optionTone(index);

          return (
            <div
              key={option.id}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-black ${tone.badge}`}
              >
                {String.fromCharCode(65 + index)}
              </span>
              <span className="text-sm font-medium text-slate-100">
                {option.text}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col items-center gap-2">
        <button
          type="button"
          className={`${primaryButtonClass} h-11 w-full sm:w-auto sm:px-8`}
          onClick={onNext}
          disabled={advancing}
        >
          {advancing ? <Spinner className="size-4" /> : null}
          เฉลยตอนนี้
        </button>
        <p className="text-xs text-slate-500">
          ระบบจะเฉลยอัตโนมัติเมื่อหมดเวลา
        </p>
      </div>
    </section>
  );
}

function HostResultView({
  game,
  advancing,
  onNext,
}: {
  game: GameState;
  advancing: boolean;
  onNext: () => void;
}) {
  const question = game.question;
  const result = game.result;
  if (!question || !result) return null;

  const isLast = question.index + 1 >= question.total;

  return (
    <section className={`${cardClass} p-5 sm:p-8`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300">
          เฉลยข้อ {question.index + 1} / {question.total}
        </span>
        <span className="text-xs text-slate-500">
          ตอบแล้ว {result.answered}/{game.playerCount} คน
        </span>
      </div>

      <h1 className="mt-4 text-lg font-bold leading-snug text-slate-50 sm:text-xl">
        {question.text}
      </h1>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {question.options.map((option, index) => {
          const isCorrect = option.id === result.correctOptionId;
          const count = result.counts[option.id] ?? 0;
          const share =
            result.answered > 0 ? (count / result.answered) * 100 : 0;

          return (
            <div
              key={option.id}
              className={`relative overflow-hidden rounded-xl border px-4 py-3 ${resultOptionClass(isCorrect)}`}
            >
              <div
                className={`absolute inset-y-0 left-0 ${
                  isCorrect ? "bg-emerald-400/15" : "bg-white/5"
                }`}
                style={{ width: `${share}%` }}
              />
              <div className="relative flex items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-black text-slate-200">
                  {String.fromCharCode(65 + index)}
                </span>
                <span className="text-sm font-medium text-slate-100">
                  {option.text}
                </span>
                {isCorrect ? (
                  <span className="text-sm text-emerald-300">✓</span>
                ) : null}
                <span className="ml-auto shrink-0 font-mono text-xs text-slate-400">
                  {count} คน
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-sm font-semibold text-slate-200">อันดับตอนนี้</h2>
        <div className="mt-3">
          <Leaderboard entries={result.leaderboard} limit={5} />
        </div>
      </div>

      <button
        type="button"
        className={`${primaryButtonClass} mt-6 h-11 w-full`}
        onClick={onNext}
        disabled={advancing}
      >
        {advancing ? <Spinner className="size-4" /> : null}
        {isLast ? "ดูผลสรุป" : "ข้อถัดไป ▶"}
      </button>
    </section>
  );
}

function HostFinishedView({ game }: { game: GameState }) {
  const entries = game.leaderboard ?? [];

  return (
    <section className={`${cardClass} p-5 text-center sm:p-8`}>
      <span className="text-4xl">🏆</span>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-50">
        จบเกมแล้ว!
      </h1>
      <p className="mt-1 text-sm text-slate-400">
        ผู้เล่น {entries.length} คน · เกมนี้จบครบทุกข้อแล้ว
      </p>

      <div className="mx-auto mt-6 max-w-xl text-left">
        <h2 className="text-sm font-semibold text-slate-200">อันดับสุดท้าย</h2>
        <div className="mt-3">
          <Leaderboard entries={entries} />
        </div>
      </div>

      <Link
        href="/dashboard"
        className={`${secondaryButtonClass} mt-6 inline-flex`}
      >
        กลับไปคลังควิซ
      </Link>
    </section>
  );
}
