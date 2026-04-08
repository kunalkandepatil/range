type AnyRecord = Record<string, unknown>;

function isRecord(v: unknown): v is AnyRecord {
  return typeof v === "object" && v !== null;
}

function getString(obj: AnyRecord, key: string): string | null {
  const v = obj[key];
  return typeof v === "string" && v.trim() ? v : null;
}

export function formatAppError(err: unknown): string {
  if (typeof err === "string" && err.trim()) return err;

  if (err instanceof Error && err.message) {
    return err.message;
  }

  if (isRecord(err)) {
    const message = getString(err, "message") ?? getString(err, "error_description");
    const code = getString(err, "code");
    const details = getString(err, "details");
    const hint = getString(err, "hint");

    const base = message ?? "Unexpected error";

    const friendlyHint = supabaseFriendlyHint(code);
    const parts = [base];

    if (code) parts.push(`(code: ${code})`);
    if (details) parts.push(details);
    if (hint) parts.push(hint);
    if (friendlyHint) parts.push(friendlyHint);

    return parts.join(" ");
  }

  return "Unexpected error";
}

function supabaseFriendlyHint(code: string | null): string | null {
  // Common Postgres error codes
  if (code === "42501") {
    return "Hint: RLS may be enabled without an INSERT policy. Disable RLS on `rooms` or add a policy.";
  }
  if (code === "23503") {
    return "Hint: Your `rooms.p1_id/p2_id` might still reference `auth.users(id)`. Run the schema migration in `supabase/schema.sql` to drop those FKs.";
  }
  if (code === "42P01") {
    return "Hint: Table `rooms` does not exist. Run the SQL in `supabase/schema.sql`.";
  }

  // Common PostgREST codes
  if (code === "PGRST301") {
    return "Hint: Permission issue. Check RLS/policies and that you’re using the correct anon key/project.";
  }

  return null;
}
