"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

const fdi = z.number().int().refine((n) => { const q = Math.floor(n / 10), p = n % 10; return q >= 1 && q <= 4 && p >= 1 && p <= 8; }, "ซี่ฟันไม่ถูกต้อง");
const custom = z.object({ missing: z.boolean().optional(), sink: z.number().min(0).max(1).optional(), tilt: z.boolean().optional(), dx: z.number().min(-6).max(6).optional(),
  dz: z.number().min(-6).max(6).optional(), rot: z.number().min(-90).max(90).optional(), resto: z.enum(["none", "filling", "crown"]).optional() }).strict();
const customs = z.record(z.string().regex(/^[1-4][1-8]$/), custom).refine((o) => Object.keys(o).length <= 32);

export async function saveCustoms(input: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]); const p = customs.safeParse(input); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    if (!rateLimit(`cust:${me.id}`, 60, 60_000)) return fail("ทำรายการเร็วเกินไป");
    await db.insert(t.teethCustoms).values({ userId: me.id, customs: p.data }).onConflictDoUpdate({ target: t.teethCustoms.userId, set: { customs: p.data, updatedAt: new Date() } });
    return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
const symptom = z.object({ zone: z.number().int().min(1).max(6), tooth: fdi.nullable(), symptoms: z.array(z.string().trim().min(1).max(40)).max(12), pain: z.number().int().min(0).max(10), note: z.string().trim().max(1000).optional() });
export async function addSymptomReport(input: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]); const p = symptom.safeParse(input); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    if (!rateLimit(`sym:${me.id}`, 20, 60_000)) return fail("ทำรายการเร็วเกินไป");
    const [c] = await db.select().from(t.teethCustoms).where(eq(t.teethCustoms.userId, me.id)).limit(1);
    await db.insert(t.symptomReports).values({ userId: me.id, zone: p.data.zone, toothNumber: p.data.tooth, symptoms: p.data.symptoms, pain: p.data.pain, note: p.data.note || null, customs: c?.customs ?? {} });
    revalidatePath("/diagram"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
const treat = z.object({ tooth: fdi, category: z.enum(["medical", "cosmetic"]), title: z.string().trim().min(1).max(120), diagnosis: z.string().trim().max(500).optional(),
  performedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), clinic: z.string().trim().max(120).optional(), dentist: z.string().trim().max(120).optional(),
  status: z.enum(["Done", "Pending"]), cost: z.number().min(0).max(10_000_000) });
export async function addTreatment(input: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]); const p = treat.safeParse(input); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    if (!rateLimit(`trt:${me.id}`, 30, 60_000)) return fail("ทำรายการเร็วเกินไป");
    const d = p.data; await db.insert(t.treatmentRecords).values({ userId: me.id, toothNumber: d.tooth, category: d.category, title: d.title, diagnosis: d.diagnosis || null,
      performedAt: d.performedAt, clinicName: d.clinic || null, dentistName: d.dentist || null, status: d.status, totalCost: String(d.cost) });
    revalidatePath("/diagram"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function deleteTreatment(id: string): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient"]); if (!z.string().uuid().safeParse(id).success) return fail("ข้อมูลไม่ถูกต้อง");
    await db.delete(t.treatmentRecords).where(and(eq(t.treatmentRecords.id, id), eq(t.treatmentRecords.userId, me.id)));
    revalidatePath("/diagram"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
