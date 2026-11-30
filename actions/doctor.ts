"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const schema = z.object({
  fullName: z.string().trim().min(2).max(120), license: z.string().trim().min(3).max(30).regex(/^[0-9A-Za-zก-๙\-\/ ]+$/, "เลขใบประกอบไม่ถูกต้อง"),
  specialty: z.string().trim().min(2, "กรุณากรอกความเชี่ยวชาญ").max(120), years: z.number().int().min(0).max(70), experienceText: z.string().trim().max(1000).optional(),
  education: z.string().trim().min(2, "กรุณากรอกวุฒิการศึกษา").max(500), bio: z.string().trim().max(1500).optional(), slotMinutes: z.union([z.literal(15), z.literal(20), z.literal(30), z.literal(45), z.literal(60)]),
  availability: z.array(z.object({ weekday: z.number().int().min(0).max(6), start: hhmm, end: hhmm })).max(7).refine((a) => a.every((x) => x.end > x.start) && new Set(a.map((x) => x.weekday)).size === a.length, "เวลาทำการไม่ถูกต้อง"),
});
export async function saveDoctorProfile(input: unknown): Promise<ActionResult<{ status: string }>> {
  try {
    const me = await actionMe(["doctor"]); const p = schema.safeParse(input); if (!p.success) return fail(p.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง");
    if (!rateLimit(`doc:${me.id}`, 20, 60_000)) return fail("ทำรายการเร็วเกินไป");
    const d = p.data; const [cur] = await db.select().from(t.doctorProfiles).where(eq(t.doctorProfiles.id, me.id)).limit(1);
    // Changing the licence number sends the account back to review; otherwise status is kept (approved stays approved).
    const licenceChanged = !cur || (cur.licenseNumber ?? "") !== d.license;
    const status = !cur || cur.status === "incomplete" || cur.status === "rejected" || licenceChanged ? "pending" : cur.status;
    await db.transaction(async (tx) => {
      await tx.update(t.profiles).set({ fullName: d.fullName }).where(eq(t.profiles.id, me.id));
      const vals = { licenseNumber: d.license, specialty: d.specialty || null, experienceYears: d.years, experienceText: d.experienceText || null, education: d.education || null, bio: d.bio || null, slotMinutes: d.slotMinutes, status, ...(status === "pending" ? { rejectedReason: null } : {}) };
      await tx.insert(t.doctorProfiles).values({ id: me.id, ...vals }).onConflictDoUpdate({ target: t.doctorProfiles.id, set: vals });
      await tx.delete(t.doctorAvailability).where(eq(t.doctorAvailability.doctorId, me.id));
      if (d.availability.length) await tx.insert(t.doctorAvailability).values(d.availability.map((a) => ({ doctorId: me.id, weekday: a.weekday, startTime: a.start, endTime: a.end })));
    });
    revalidatePath("/doctor"); revalidatePath("/consult"); return { ok: true, status };
  } catch (e) { return fail(msg(e)); }
}