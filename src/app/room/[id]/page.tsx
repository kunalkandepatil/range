"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import styles from "./page.module.css";

import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { Logo } from "@/components/Logo";
import { Confetti } from "@/components/Confetti";
import { NumberDial } from "@/components/NumberDial";
import { supabase } from "@/lib/supabaseBrowser";
import { getOrCreatePlayerId } from "@/lib/playerId";
import type { Feedback, RoomRow, Turn } from "@/lib/types";
import { clampGuess, otherTurn, validateFeedback } from "@/lib/game";
import { formatAppError } from "@/lib/errors";
import { BOT_PLAYER_ID, randomSecretValue } from "@/lib/bot";

type RoomChangePayload = { new: unknown };

type Move = {
  guess: number;
  feedback: "higher" | "lower" | "correct";
  attacker: Turn;
  target: Turn;
};

type Range = {
  min: number;
  max: number;
};

type StoredBotRange = {
  min: number;
  max: number;
};

function botRangeStorageKey(roomId: string) {
  return `range:bot:${roomId}`;
}

function readBotRange(roomId: string): StoredBotRange {
  if (typeof window === "undefined") return { min: 1, max: 100 };
  try {
    const raw = window.localStorage.getItem(botRangeStorageKey(roomId));
    if (!raw) return { min: 1, max: 100 };
    const parsed = JSON.parse(raw) as Partial<StoredBotRange>;
    const min = typeof parsed.min === "number" ? parsed.min : 1;
    const max = typeof parsed.max === "number" ? parsed.max : 100;
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 1, max: 100 };
    return { min: clampTo100(min), max: clampTo100(max) };
  } catch {
    return { min: 1, max: 100 };
  }
}

function writeBotRange(roomId: string, next: StoredBotRange) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(botRangeStorageKey(roomId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function clearBotRange(roomId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(botRangeStorageKey(roomId));
  } catch {
    // ignore
  }
}

function pickMidGuess(range: StoredBotRange): number {
  const min = clampTo100(range.min);
  const max = clampTo100(range.max);
  if (min >= max) return min;
  return clampTo100(Math.floor((min + max) / 2));
}

function clampTo100(n: number) {
  return Math.max(1, Math.min(100, n));
}

function initialRanges(): Record<Turn, Range> {
  return {
    p1: { min: 1, max: 100 },
    p2: { min: 1, max: 100 }
  };
}

async function fetchRoomById(id: string): Promise<RoomRow | null> {
  const { data, error } = await supabase
    .schema("public")
    .from("rooms")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return (data as RoomRow) ?? null;
}

function getRole(room: RoomRow, userId: string): Turn | null {
  if (room.p1_id === userId) return "p1";
  if (room.p2_id === userId) return "p2";
  return null;
}

export default function RoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const roomId = String(params.id || "").toUpperCase();

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [secretValue, setSecretValue] = useState(50);
  const [guessValue, setGuessValue] = useState(50);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  const [moves, setMoves] = useState<Move[]>([]);
  const lastMoveKeyRef = useRef<string>("");
  const [ranges, setRanges] = useState<Record<Turn, Range>>(() => initialRanges());

  const botBusyRef = useRef(false);
  const botMemoryKeyRef = useRef<string>("");


  useEffect(() => {
    void (async () => {
      const pid = getOrCreatePlayerId();
      setPlayerId(pid);

      try {
        const latest = await fetchRoomById(roomId);
        if (!latest) {
          setError("Room not found");
          return;
        }
        setRoom(latest);
      } catch (e) {
        setError(formatAppError(e));
      }
    })();
  }, [roomId]);

  const isBotOpponent = useMemo(() => {
    if (!room) return false;
    return room.p2_id === BOT_PLAYER_ID && room.p1_id != null && room.p1_id !== BOT_PLAYER_ID;
  }, [room]);

  // Reset bot memory when the room is reset.
  useEffect(() => {
    if (!room) return;
    if (!isBotOpponent) return;

    if (room.status === "waiting" || room.status === "setup") {
      botMemoryKeyRef.current = "";
      clearBotRange(room.id);
    }
  }, [isBotOpponent, room]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current != null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rooms",
          filter: `id=eq.${roomId}`
        },
        (_payload: RoomChangePayload) => {
          // Fetching is more reliable than trusting payload.new.
          void (async () => {
            try {
              const latest = await fetchRoomById(roomId);
              if (latest) setRoom(latest);
            } catch (e) {
              // Don't spam the UI; keep last known state.
              console.error("Realtime fetch failed", e);
            }
          })();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  const role = useMemo(() => {
    if (!room || !playerId) return null;
    return getRole(room, playerId);
  }, [room, playerId]);

  const defenderRole = useMemo(() => {
    if (!room) return null;
    return otherTurn(room.current_turn);
  }, [room]);

  // BOT: auto-select its secret during setup.
  useEffect(() => {
    if (!room) return;
    if (!isBotOpponent) return;
    if (room.status !== "setup") return;
    if (room.p2_secret != null) return;
    if (botBusyRef.current) return;

    botBusyRef.current = true;
    void (async () => {
      try {
        const secret = randomSecretValue();
        const { error: updateErr } = await supabase
          .schema("public")
          .from("rooms")
          .update({ p2_secret: secret })
          .eq("id", room.id);

        if (updateErr) throw updateErr;
      } catch (e) {
        console.error("Bot set secret failed", e);
      } finally {
        botBusyRef.current = false;
      }
    })();
  }, [isBotOpponent, room]);

  const mySecret = useMemo(() => {
    if (!room || !role) return null;
    return role === "p1" ? room.p1_secret : room.p2_secret;
  }, [room, role]);

  const opponentSecret = useMemo(() => {
    if (!room || !role) return null;
    return role === "p1" ? room.p2_secret : room.p1_secret;
  }, [room, role]);

  const canSetSecret = useMemo(() => {
    if (!room || !role) return false;
    if (room.status !== "setup") return false;
    return mySecret == null;
  }, [room, role, mySecret]);

  const isMyTurnToGuess = useMemo(() => {
    if (!room || !role) return false;
    if (room.status !== "playing") return false;
    if (room.current_turn !== role) return false;
    // Only allow a new guess if there's no pending guess awaiting feedback.
    return room.last_guess == null || room.last_feedback != null;
  }, [room, role]);

  const isMyTurnToDefend = useMemo(() => {
    if (!room || !role) return false;
    if (room.status !== "playing") return false;
    if (defenderRole !== role) return false;
    return room.last_guess != null && room.last_feedback == null;
  }, [room, role, defenderRole]);

  const iWasLastAttacker = useMemo(() => {
    if (!room || !role) return false;
    if (room.status !== "playing") return false;
    if (room.last_feedback == null) return false;
    // After feedback, current_turn becomes the previous defender.
    // So the previous attacker is otherTurn(current_turn).
    return role === otherTurn(room.current_turn);
  }, [room, role]);

  const iWasLastDefender = useMemo(() => {
    if (!room || !role) return false;
    if (room.status !== "playing") return false;
    if (room.last_feedback == null) return false;
    // After feedback, current_turn becomes the previous defender.
    return role === room.current_turn;
  }, [room, role]);

  const lastCall = useMemo(() => {
    if (!room) return null;
    if (room.last_feedback !== "higher" && room.last_feedback !== "lower") return null;
    return room.last_feedback;
  }, [room]);

  useEffect(() => {
    if (!room) return;

    // Reset local move memory when a new match is being set up.
    if (room.status === "waiting" || room.status === "setup") {
      setMoves([]);
      lastMoveKeyRef.current = "";
      setRanges(initialRanges());
      return;
    }

    if (room.last_guess == null) return;
    if (
      room.last_feedback !== "higher" &&
      room.last_feedback !== "lower" &&
      room.last_feedback !== "correct"
    ) {
      return;
    }

    const key = `${room.last_guess}:${room.last_feedback}:${room.status}:${room.current_turn}`;
    if (key === lastMoveKeyRef.current) return;
    lastMoveKeyRef.current = key;

    const feedback = room.last_feedback;

    // Who was guessing which secret?
    // - For higher/lower, we set current_turn = defender, so target === current_turn.
    // - For correct, we DON'T change current_turn, so attacker === current_turn.
    const attacker: Turn =
      feedback === "correct" && room.status === "finished"
        ? room.current_turn
        : otherTurn(room.current_turn);
    const target: Turn = otherTurn(attacker);

    setMoves((prev) => {
      const next: Move[] = [...prev, { guess: room.last_guess as number, feedback, attacker, target }];
      return next.slice(-3);
    });

    setRanges((prev) => {
      const cur = prev[attacker];
      const next: Record<Turn, Range> = { ...prev };

      if (feedback === "higher") {
        next[attacker] = { min: Math.max(cur.min, clampTo100((room.last_guess as number) + 1)), max: cur.max };
      } else if (feedback === "lower") {
        next[attacker] = { min: cur.min, max: Math.min(cur.max, clampTo100((room.last_guess as number) - 1)) };
      } else if (feedback === "correct") {
        const g = clampTo100(room.last_guess as number);
        next[attacker] = { min: g, max: g };
      }

      // Prevent inverted ranges; keep last known valid bounds.
      if (next[attacker].min > next[attacker].max) return prev;
      return next;
    });
  }, [room]);

  // BOT: update its guess range when its last guess gets feedback.
  useEffect(() => {
    if (!room) return;
    if (!isBotOpponent) return;
    if (room.last_guess == null) return;
    if (room.last_feedback == null) return;
    if (
      room.last_feedback !== "higher" &&
      room.last_feedback !== "lower" &&
      room.last_feedback !== "correct"
    ) {
      return;
    }

    const key = `bot:${room.last_guess}:${room.last_feedback}:${room.status}:${room.current_turn}`;
    if (key === botMemoryKeyRef.current) return;
    botMemoryKeyRef.current = key;

    const feedback = room.last_feedback;
    const attacker: Turn =
      feedback === "correct" && room.status === "finished"
        ? room.current_turn
        : otherTurn(room.current_turn);

    if (attacker !== "p2") return;

    const guess = clampTo100(room.last_guess as number);
    const prev = readBotRange(room.id);
    let next: StoredBotRange = prev;

    if (feedback === "higher") {
      next = { min: Math.max(prev.min, guess + 1), max: prev.max };
    } else if (feedback === "lower") {
      next = { min: prev.min, max: Math.min(prev.max, guess - 1) };
    } else if (feedback === "correct") {
      next = { min: guess, max: guess };
    }

    // Keep it sane.
    next = { min: clampTo100(next.min), max: clampTo100(next.max) };
    if (next.min > next.max) {
      next = { min: 1, max: 100 };
    }
    writeBotRange(room.id, next);
  }, [isBotOpponent, room]);

  // BOT: defend when the human guesses the bot's secret.
  useEffect(() => {
    if (!room) return;
    if (!isBotOpponent) return;
    if (room.status !== "playing") return;
    if (room.last_guess == null) return;
    if (room.last_feedback != null) return;
    if (room.p2_secret == null) return;

    const defender = otherTurn(room.current_turn);
    if (defender !== "p2") return;
    if (botBusyRef.current) return;

    botBusyRef.current = true;
    void (async () => {
      try {
        const secret = clampGuess(room.p2_secret as number);
        const guess = clampGuess(room.last_guess as number);

        const feedback: Feedback =
          guess === secret ? "correct" : guess < secret ? "higher" : "lower";

        const nextPatch: Partial<RoomRow> =
          feedback === "correct"
            ? { last_feedback: "correct", status: "finished" }
            : { last_feedback: feedback, current_turn: "p2" };

        const { error: updateErr } = await supabase
          .schema("public")
          .from("rooms")
          .update(nextPatch)
          .eq("id", room.id);

        if (updateErr) throw updateErr;
      } catch (e) {
        console.error("Bot defend failed", e);
      } finally {
        botBusyRef.current = false;
      }
    })();
  }, [isBotOpponent, room]);

  // BOT: guess the human's secret when it's the bot's turn.
  useEffect(() => {
    if (!room) return;
    if (!isBotOpponent) return;
    if (room.status !== "playing") return;
    if (room.current_turn !== "p2") return;

    const ready = room.last_guess == null || room.last_feedback != null;
    if (!ready) return;
    if (botBusyRef.current) return;

    const range = readBotRange(room.id);
    const guess = pickMidGuess(range);

    botBusyRef.current = true;
    void (async () => {
      try {
        const { error: updateErr } = await supabase
          .schema("public")
          .from("rooms")
          .update({ last_guess: guess, last_feedback: null })
          .eq("id", room.id);

        if (updateErr) throw updateErr;
      } catch (e) {
        console.error("Bot guess failed", e);
      } finally {
        botBusyRef.current = false;
      }
    })();
  }, [isBotOpponent, room]);

  const myRangeHint = useMemo(() => {
    if (!room || !role) return null;
    const r = ranges[role];
    if (!r) return null;
    if (r.min > r.max) return null;
    return r;
  }, [ranges, role, room]);

  const onSetSecret = useCallback(async () => {
    if (!room || !role) return;
    setBusy(true);
    setError(null);
    try {
      const n = clampGuess(secretValue);

      const patch: Partial<RoomRow> =
        role === "p1" ? { p1_secret: n } : { p2_secret: n };

      const { error: updateErr } = await supabase
        .schema("public")
        .from("rooms")
        .update(patch)
        .eq("id", room.id);

      if (updateErr) throw updateErr;

      // Re-fetch to decide if we can start playing.
      const { data: latest, error: fetchErr } = await supabase
        .schema("public")
        .from("rooms")
        .select("*")
        .eq("id", room.id)
        .single();

      if (fetchErr) throw fetchErr;
      const latestRoom = latest as RoomRow;

      if (
        latestRoom.p1_secret != null &&
        latestRoom.p2_secret != null &&
        latestRoom.status !== "playing"
      ) {
        const { error: startErr } = await supabase
          .schema("public")
          .from("rooms")
          .update({
            status: "playing",
            current_turn: "p1",
            last_guess: null,
            last_feedback: null
          })
          .eq("id", room.id);

        if (startErr) throw startErr;
      }

    } catch (e) {
      console.error("Set secret failed", e);
      setError(formatAppError(e));
    } finally {
      setBusy(false);
    }
  }, [room, role, secretValue]);

  const onSubmitGuess = useCallback(async () => {
    if (!room || !role) return;
    setBusy(true);
    setError(null);
    try {
      if (room.status !== "playing") throw new Error("Not in playing state");
      if (room.current_turn !== role) throw new Error("Not your turn");

      const n = clampGuess(guessValue);

      const { error: updateErr } = await supabase
        .schema("public")
        .from("rooms")
        .update({ last_guess: n, last_feedback: null })
        .eq("id", room.id);

      if (updateErr) throw updateErr;
    } catch (e) {
      console.error("Submit guess failed", e);
      setError(formatAppError(e));
    } finally {
      setBusy(false);
    }
  }, [room, role, guessValue]);

  const onFeedback = useCallback(
    async (feedback: Feedback) => {
      if (!room || !role) return;
      setBusy(true);
      setError(null);
      try {
        if (room.status !== "playing") throw new Error("Not in playing state");
        if (defenderRole !== role) throw new Error("Not your turn to defend");
        if (room.last_guess == null) throw new Error("No guess to respond to");
        if (room.last_feedback != null) {
          throw new Error("Feedback already provided");
        }
        if (mySecret == null) throw new Error("Set your secret first");

        const check = validateFeedback({
          secret: mySecret,
          guess: room.last_guess,
          feedback
        });
        if (!check.ok) throw new Error(check.error);

        const nextPatch: Partial<RoomRow> =
          feedback === "correct"
            ? { last_feedback: "correct", status: "finished" }
            : {
                last_feedback: feedback,
                current_turn: defenderRole
              };

        const { error: updateErr } = await supabase
          .schema("public")
          .from("rooms")
          .update(nextPatch)
          .eq("id", room.id);

        if (updateErr) throw updateErr;
      } catch (e) {
        console.error("Send feedback failed", e);
        setError(formatAppError(e));
      } finally {
        setBusy(false);
      }
    },
    [room, role, defenderRole, mySecret]
  );

  useEffect(() => {
    if (!room || !role) return;
    if (!isMyTurnToDefend) return;
    if (room.last_guess == null) return;
    if (mySecret == null) return;

    if (room.last_guess === mySecret) {
      // Auto-resolve correct guesses to match the Figma UX (no explicit "Correct" button).
      void onFeedback("correct");
    }
  }, [isMyTurnToDefend, mySecret, onFeedback, role, room]);

  const finishedBanner = useMemo(() => {
    if (!room || !role) return null;
    if (room.status !== "finished") return null;

    const attacker = room.current_turn;

    const iAmWinner = role === attacker;
    return {
      text: iAmWinner ? "WIN" : "LOSE",
    } as const;
  }, [room, role]);

  const onHome = useCallback(() => {
    router.push("/");
  }, [router]);
  const onCopyRoomCode = useCallback(async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.id);
      setCopied(true);
      if (copiedTimerRef.current != null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 1200);
    } catch (e) {
      console.warn("Clipboard copy failed", e);
    }
  }, [room]);

  const lastMoveRange = useMemo(() => {
    const r = myRangeHint ?? { min: 1, max: 100 };
    const leftPct = ((r.min - 1) / 99) * 100;
    const rightPct = ((r.max - 1) / 99) * 100;
    const widthPct = Math.max(0, rightPct - leftPct);
    return { min: r.min, max: r.max, leftPct, widthPct };
  }, [myRangeHint]);

  if (!room) {
    return (
      <Screen>
        <div className={styles.loading}>Loading…</div>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className={styles.root}>
        {room.status === "finished" && finishedBanner?.text === "WIN" ? (
          <Confetti active seed={`${room.id}:${room.last_guess ?? ""}`} />
        ) : null}
        {room.status === "waiting" ? (
          <div className={styles.stack}>
            <Logo />
            <div className={styles.tagline}>multiplayer number guessing game.</div>
            <div className={styles.divider} aria-hidden />

            <div className={styles.title}>CREATE A ROOM</div>

            <div className={styles.codePill}>{room.id}</div>
            <Button onClick={onCopyRoomCode} disabled={busy} variant="greenSolid" size="md">
              {copied ? "COPIED" : "COPY"}
            </Button>

            <div className={styles.spacer} />

            <div className={styles.statusPill}>
              <span className="spinner" aria-hidden />
              <span>waiting for opponent</span>
            </div>
          </div>
        ) : null}

        {room.status === "setup" ? (
          <div className={styles.stack}>
            <Logo />
            <div className={styles.tagline}>multiplayer number guessing game.</div>
            <div className={styles.divider} aria-hidden />

            <div className={styles.title}>SELECT NUMBER</div>

            {canSetSecret ? (
              <>
                <div className={styles.dial}>
                  <NumberDial value={secretValue} onChange={setSecretValue} />
                </div>
                <Button onClick={onSetSecret} disabled={busy} variant="orangeSolid" size="md">
                  SELECT
                </Button>
              </>
            ) : null}

            <div className={styles.spacer} />

            {!canSetSecret && opponentSecret == null ? (
              <div className={styles.statusPill}>
                <span className="spinner" aria-hidden />
                <span>opponent still selecting.</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {room.status === "playing" ? (
          <div className={styles.stack}>
            <div className={styles.lastMoveCard}>
              <div className={styles.lastMoveLabel}>LAST MOVE</div>

              <div className={styles.lastMoveRangeText}>
                RANGE : {lastMoveRange.min} - {lastMoveRange.max}
              </div>

              <div className={styles.lastMoveTrack} aria-hidden>
                <div
                  className={styles.lastMoveFill}
                  style={{ left: `${lastMoveRange.leftPct}%`, width: `${lastMoveRange.widthPct}%` }}
                />
              </div>

              <div className={styles.lastMoveScale} aria-hidden>
                <span>{lastMoveRange.min}</span>
                <span>{lastMoveRange.max}</span>
              </div>
            </div>

            <div className={styles.yourNumberPill}>
              YOUR NUMBER : <span className={styles.yourNumberValue}>{mySecret ?? "—"}</span>
            </div>

            <div className={styles.divider} aria-hidden />

            {isMyTurnToDefend ? (
              <>
                <div className={styles.title}>OPPONENT’S GUESS</div>
                <div className={styles.opponentGuessPill}>
                  <span className={styles.opponentGuessValue}>{room.last_guess ?? "—"}</span>
                </div>

                <div className={styles.actionsCol}>
                  <Button
                    onClick={() => onFeedback("higher")}
                    disabled={busy}
                    variant="greenSolid"
                    size="md"
                  >
                    HIGHER
                  </Button>
                  <Button onClick={() => onFeedback("lower")} disabled={busy} variant="redSolid" size="md">
                    LOWER
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className={styles.title}>GUESS NUMBER</div>
                <div className={styles.dial}>
                  <NumberDial value={guessValue} onChange={setGuessValue} />
                </div>

                <Button
                  onClick={onSubmitGuess}
                  disabled={busy || !isMyTurnToGuess}
                  variant="orangeSolid"
                  size="md"
                >
                  GUESS
                </Button>

                {iWasLastAttacker && lastCall ? (
                  <>
                    <div className={styles.subTitle}>OPPONENT’S SAYS</div>
                    <Button disabled variant={lastCall === "lower" ? "redSolid" : "greenSolid"} size="md">
                      {lastCall === "lower" ? "LOWER" : "HIGHER"}
                    </Button>
                  </>
                ) : null}
              </>
            )}

            <div className={styles.spacer} />

            {!isMyTurnToGuess && !isMyTurnToDefend ? (
              <div className={styles.statusPill}>
                <span className="spinner" aria-hidden />
                <span>waiting for opponent</span>
              </div>
            ) : null}
          </div>
        ) : null}

        {room.status === "finished" && finishedBanner ? (
          <div className={styles.stack}>
            {finishedBanner.text === "WIN" ? (
              <>
                <div className={styles.bigNumber}>
                  <div className={styles.bigNumberShadow}>{room.last_guess ?? ""}</div>
                  <div className={styles.bigNumberFront}>{room.last_guess ?? ""}</div>
                </div>
                <div className={styles.finishTitle}>YOU GUESS RIGHT</div>

                <div className={styles.finishBanner}>
                  <div className={styles.finishBannerShadow} aria-hidden>
                    {"<< win >>"}
                  </div>
                  <div className={styles.finishBannerWin}>{"<< win >>"}</div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.finishTitle}>OPPONENT GUESSED</div>

                <div className={styles.finishBanner}>
                  <div className={styles.finishBannerShadow} aria-hidden>
                    {"<< lose >>"}
                  </div>
                  <div className={styles.finishBannerLose}>{"<< lose >>"}</div>
                </div>
              </>
            )}

            <div className={styles.spacer} />

            <Button onClick={onHome} disabled={busy} variant="neutralSolid" size="md">
              HOME
            </Button>
          </div>
        ) : null}

        {error ? <div className={styles.error}>{error}</div> : null}
      </div>
    </Screen>
  );
}
