import "server-only";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { decrypt, encrypt } from "@/lib/crypto";
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

export async function saveRefreshToken(userId: string, token: string, scopes?: string | null) {
  const row = { userId, refreshTokenEnc: encrypt(token), scopes: scopes ?? CALENDAR_SCOPE, updatedAt: new Date() };
  await db.insert(t.googleTokens).values(row).onConflictDoUpdate({ target: t.googleTokens.userId, set: row });
}
export async function hasCalendar(userId: string) {
  const [r] = await db.select({ u: t.googleTokens.userId }).from(t.googleTokens).where(eq(t.googleTokens.userId, userId)).limit(1); return !!r;
}
async function accessToken(userId: string): Promise<string | null> {
  const [row] = await db.select().from(t.googleTokens).where(eq(t.googleTokens.userId, userId)).limit(1);
  if (!row || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return null;
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: decrypt(row.refreshTokenEnc), grant_type: "refresh_token" }), cache: "no-store" });
    const json = (await res.json()) as { access_token?: string; error?: string };
    if (json.error === "invalid_grant") { await db.delete(t.googleTokens).where(eq(t.googleTokens.userId, userId)); return null; }
    return json.access_token ?? null;
  } catch { return null; }
}
export interface EventInput { summary: string; description: string; start: Date; end: Date }
/** Adds the event directly to the user's primary Google Calendar with a 15-minute popup reminder (no .ics). */
export async function createCalendarEvent(userId: string, e: EventInput): Promise<string | null> {
  const token = await accessToken(userId); if (!token) return null;
  try {
    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", { method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ summary: e.summary, description: e.description, start: { dateTime: e.start.toISOString() }, end: { dateTime: e.end.toISOString() },
        reminders: { useDefault: false, overrides: [{ method: "popup", minutes: 15 }] } }) });
    if (!res.ok) return null; return ((await res.json()) as { id?: string }).id ?? null;
  } catch { return null; }
}
export async function deleteCalendarEvent(userId: string, eventId: string | null) {
  if (!eventId) return; const token = await accessToken(userId); if (!token) return;
  try { await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }); } catch { /* best effort */ }
}
