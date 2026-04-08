"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import styles from "./page.module.css";

import { Screen } from "@/components/Screen";
import { Button } from "@/components/Button";
import { TextInput } from "@/components/TextInput";
import { Logo } from "@/components/Logo";
import { supabase } from "@/lib/supabaseBrowser";
import { generateRoomId, normalizeRoomId } from "@/lib/roomCode";
import { getOrCreatePlayerId } from "@/lib/playerId";
import { formatAppError } from "@/lib/errors";
import { BOT_PLAYER_ID } from "@/lib/bot";

export default function JoinPage() {
  const router = useRouter();

  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedJoinCode = useMemo(
    () => normalizeRoomId(joinCode),
    [joinCode]
  );

  const onJoin = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const pid = getOrCreatePlayerId();
      const roomId = normalizedJoinCode;
      if (roomId.length !== 6) throw new Error("Enter a 6-character room code");

      const { data: room, error: fetchError } = await supabase
        .schema("public")
        .from("rooms")
        .select("id,p1_id,p2_id,status")
        .eq("id", roomId)
        .maybeSingle();

      if (fetchError) throw fetchError;
      if (!room) throw new Error("Room not found");
      if (room.p1_id === pid) {
        router.push(`/room/${roomId}`);
        return;
      }
      if (room.p2_id && room.p2_id !== pid) {
        throw new Error("Room is full");
      }

      if (!room.p2_id) {
        const { error: updateError } = await supabase
          .schema("public")
          .from("rooms")
          .update({ p2_id: pid, status: "setup" })
          .eq("id", roomId);

        if (updateError) throw updateError;
      }

      router.push(`/room/${roomId}`);
    } catch (e) {
      console.error("Join room failed", e);
      setError(formatAppError(e));
    } finally {
      setBusy(false);
    }
  }, [normalizedJoinCode, router]);

  const onPlayBot = useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const pid = getOrCreatePlayerId();
      const roomId = generateRoomId();

      const { error: insertError } = await supabase.schema("public").from("rooms").insert({
        id: roomId,
        p1_id: pid,
        p2_id: BOT_PLAYER_ID,
        status: "setup"
      });

      if (insertError) throw insertError;

      router.push(`/room/${roomId}`);
    } catch (e) {
      console.error("Create bot room failed", e);
      setError(formatAppError(e));
    } finally {
      setBusy(false);
    }
  }, [router]);

  return (
    <Screen>
      <div className={styles.root}>
        <div className={styles.logo}>
          <Logo />
        </div>
        <div className={styles.tagline}>multiplayer number guessing game.</div>
        <div className={styles.divider} aria-hidden />

        <div className={styles.title}>JOIN A ROOM</div>

        <div className={styles.code}>
          <TextInput
            value={joinCode}
            onChange={setJoinCode}
            placeholder="CODE"
            maxLength={6}
            variant="pill"
            inputMode="text"
          />
        </div>

        <div className={styles.joinAction}>
          <Button onClick={onJoin} disabled={busy} variant="greenSolid" size="md">
            JOIN
          </Button>
        </div>

        <div className={styles.botAction}>
          <Button onClick={onPlayBot} disabled={busy} variant="orangeOutline" size="md">
            PLAY WITH BOT
          </Button>
        </div>

        {busy ? (
          <div className={styles.statusPill}>
            <span className="spinner" aria-hidden />
            <span>connecting to opponent</span>
          </div>
        ) : null}

        {error ? <div className={styles.error}>{error}</div> : null}
      </div>
    </Screen>
  );
}
