export type RoomStatus = "waiting" | "setup" | "playing" | "finished";
export type Turn = "p1" | "p2";
export type Feedback = "higher" | "lower" | "correct";

export type RoomRow = {
  id: string;
  created_at: string;
  p1_id: string | null;
  p2_id: string | null;
  p1_color?: string | null;
  p2_color?: string | null;
  p1_secret: number | null;
  p2_secret: number | null;
  current_turn: Turn;
  last_guess: number | null;
  last_feedback: Feedback | null;
  status: RoomStatus;
};
