"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";
import { mergePassport } from "@/lib/passport-server";
import { insuranceSchema, onboardStep1, onboardStep2, onboardStep3, personalSchema, safetySchema } from "@/lib/passport";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/ratelimit";
const first = (e: { issues: { message: string }[] }) => e.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง";

export async function submitOnboarding(s1: unknown, s2: unknown, s3: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]);
    const a = onboardStep1.safeParse(s1), b = onboardStep2.safeParse(s2), c = onboardStep3.safeParse(s3);
    if (!a.success) return fail(first(a.error)); if (!b.success) return fail(first(b.error)); if (!c.success) return fail(first(c.error));
    await mergePassport(me.id, { ...a.data, ...b.data, ...c.data });
    await db.update(t.profiles).set({ fullName: a.data.fullName, onboardedAt: new Date() }).where(eq(t.profiles.id, me.id));
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function savePersonal(input: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]); const p = personalSchema.safeParse(input); if (!p.success) return fail(first(p.error));
    await mergePassport(me.id, p.data); await db.update(t.profiles).set({ fullName: p.data.fullName }).where(eq(t.profiles.id, me.id));
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function saveSafety(input: unknown): Promise<ActionResult> {
  try { const me = await actionMe(["patient"]); const p = safetySchema.safeParse(input); if (!p.success) return fail(first(p.error)); await mergePassport(me.id, p.data); revalidatePath("/", "layout"); return { ok: true }; }
  catch (e) { return fail(msg(e)); }
}
export async function saveInsurance(input: unknown): Promise<ActionResult> {
  try { const me = await actionMe(["patient"]); const p = insuranceSchema.safeParse(input); if (!p.success) return fail(first(p.error)); await mergePassport(me.id, p.data); revalidatePath("/", "layout"); return { ok: true }; }
  catch (e) { return fail(msg(e)); }
}
/** After the browser uploaded straight to Storage (RLS: own folder only). */
export async function attachPassportFile(kind: "avatar" | "card", path: string): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]);
    if (!rateLimit(`file:${me.id}`, 20, 60_000)) return fail("อัปโหลดบ่อยเกินไป");
    if (!new RegExp(`^${me.id}/[A-Za-z0-9._-]{1,80}$`).test(path)) return fail("ไฟล์ไม่ถูกต้อง");
    const bucket = kind === "avatar" ? "passport-avatars" : "insurance-cards";
    const [cur] = await db.select().from(t.passports).where(eq(t.passports.userId, me.id)).limit(1);
    if (!cur) return fail("กรุณากรอกข้อมูลเบื้องต้นก่อน");
    const old = kind === "avatar" ? cur.avatarPath : cur.insuranceCardPath;
    await db.update(t.passports).set(kind === "avatar" ? { avatarPath: path, updatedAt: new Date() } : { insuranceCardPath: path, updatedAt: new Date() }).where(eq(t.passports.userId, me.id));
    if (old && old !== path) await createClient().storage.from(bucket).remove([old]);
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
