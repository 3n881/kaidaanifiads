import "server-only";
import crypto from "crypto";

const CRON_SECRET = process.env.CRON_SECRET ?? "";

/** `Authorization: Bearer <CRON_SECRET>` — disabled until a real secret is set. */
export function hasServerSecret(header: string | null): boolean {
  if (CRON_SECRET.length < 32) return false;
  const given = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${CRON_SECRET}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
