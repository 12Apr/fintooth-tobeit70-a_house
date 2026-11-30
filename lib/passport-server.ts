import "server-only";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { decryptJson, encryptJson } from "@/lib/crypto";
import { createClient } from "@/lib/supabase/server";
import { EMPTY_PASSPORT, type PassportData, type PassportView } from "@/lib/passport";
type Stored = Omit<PassportData, "lastDentalCheck" | "insuranceResetDate">;

export async function loadPassportRow(userId: string) {
  const [row] = await db.select().from(t.passports).where(eq(t.passports.userId, userId)).limit(1);
  if (!row) return null;
  let data: Partial<Stored> = {};
  try { data = decryptJson<Partial<Stored>>(row.dataEnc); } catch { console.error("[passport] cannot decrypt stored data (key changed?) for", userId); }
  return { row, data: { ...EMPTY_PASSPORT, ...data, lastDentalCheck: row.lastDentalCheck ?? "", insuranceResetDate: row.insuranceResetDate ?? "" } as PassportData };
}
export async function signedUrl(bucket: string, path: string | null | undefined, ttl = 3600): Promise<string | null> {
  if (!path) return null; const { data } = await createClient().storage.from(bucket).createSignedUrl(path, ttl); return data?.signedUrl ?? null;
}
export async function getOwnerPassport(userId: string): Promise<PassportView | null> {
  const p = await loadPassportRow(userId); if (!p) return null;
  const [avatarUrl, insuranceCardUrl] = await Promise.all([signedUrl("passport-avatars", p.row.avatarPath), signedUrl("insurance-cards", p.row.insuranceCardPath)]);
  return { ...p.data, avatarUrl, insuranceCardUrl };
}
export async function mergePassport(userId: string, patch: Partial<PassportData>) {
  const cur = await loadPassportRow(userId);
  const merged: PassportData = { ...(cur?.data ?? EMPTY_PASSPORT), ...patch };
  const { lastDentalCheck, insuranceResetDate, ...rest } = merged;
  const values = { userId, dataEnc: encryptJson(rest as Stored), lastDentalCheck: lastDentalCheck || null, insuranceResetDate: insuranceResetDate || null, updatedAt: new Date() };
  await db.insert(t.passports).values(values).onConflictDoUpdate({ target: t.passports.userId, set: values });
  return merged;
}