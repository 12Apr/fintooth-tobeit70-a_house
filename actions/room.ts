"use server";
import { revalidatePath } from "next/cache";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { getAppointmentFor, roomState } from "@/lib/consult-server";
import { loadPassportRow } from "@/lib/passport-server";
import { toDoctorView } from "@/lib/passport";
import { SEXTANTS } from "@/lib/dental";

export type ChatMsg = { id: string; senderId: string; kind: string; body: string | null; mediaPath: string | null; meta: Record<string, unknown>; createdAt: string };
const uuid = z.string().uuid();
const toMsg = (m: typeof t.messages.$inferSelect): ChatMsg => ({ id: m.id, senderId: m.senderId, kind: m.kind, body: m.body, mediaPath: m.mediaPath, meta: m.meta, createdAt: m.createdAt.toISOString() });

async function openRoom(id: string) {
  const me = await actionMe(["patient", "doctor"]); if (!uuid.safeParse(id).success) throw new Error("UNAUTHORIZED");
  const a = await getAppointmentFor(id, me.id); if (!a) throw new Error("UNAUTHORIZED");
  return { me, a, state: roomState(a) };
}
export async function listMessages(id: string): Promise<ActionResult<{ items: ChatMsg[] }>> {
  try { const { a } = await openRoom(id); const rows = await db.select().from(t.messages).where(eq(t.messages.appointmentId, a.id)).orderBy(asc(t.messages.createdAt)).limit(500); return { ok: true, items: rows.map(toMsg) }; }
  catch (e) { return fail(msg(e)); }
}
export async function sendText(id: string, body: string): Promise<ActionResult> {
  try {
    const { me, a, state } = await openRoom(id); const b = z.string().trim().min(1).max(4000).safeParse(body); if (!b.success) return fail("ข้อความไม่ถูกต้อง");
    if (state !== "open") return fail("ห้องนี้ไม่เปิดให้ส่งข้อความแล้ว"); if (!rateLimit(`msg:${me.id}`, 40, 60_000)) return fail("ส่งเร็วเกินไป");
    await db.insert(t.messages).values({ appointmentId: a.id, senderId: me.id, kind: "text", body: b.data }); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
/** Auto-sent when the patient enters the room. Birth date, phone, emergency contact and ALL insurance data are stripped server-side. */
export async function ensurePassportShared(id: string): Promise<ActionResult> {
  try {
    const { me, a, state } = await openRoom(id); if (me.role !== "patient" || state !== "open") return { ok: true };
    const [exists] = await db.select({ id: t.messages.id }).from(t.messages).where(and(eq(t.messages.appointmentId, a.id), eq(t.messages.kind, "passport"))).limit(1); if (exists) return { ok: true };
    const p = await loadPassportRow(me.id); if (!p) return fail("ยังไม่มีข้อมูล Passport");
    const view = toDoctorView(p.data, null);
    await db.insert(t.messages).values({ appointmentId: a.id, senderId: me.id, kind: "passport", body: null, meta: { ...view, avatarPath: p.row.avatarPath } });
    await db.insert(t.passportAccessLog).values({ appointmentId: a.id, doctorId: a.doctorId, patientId: a.patientId });
    return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function attachMedia(id: string, kind: "image" | "video", path: string): Promise<ActionResult> {
  try {
    const { me, a, state } = await openRoom(id); if (state !== "open") return fail("ห้องนี้ไม่เปิดให้ส่งไฟล์แล้ว");
    if (!rateLimit(`media:${me.id}`, 15, 60_000)) return fail("ส่งเร็วเกินไป");
    if (!new RegExp(`^${a.id}/${me.id}/[A-Za-z0-9._-]{1,80}$`).test(path)) return fail("ไฟล์ไม่ถูกต้อง");
    await db.insert(t.messages).values({ appointmentId: a.id, senderId: me.id, kind, mediaPath: path }); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function attachDiagram(id: string): Promise<ActionResult> {
  try {
    const { me, a, state } = await openRoom(id); if (me.role !== "patient") return fail("เฉพาะผู้ป่วยที่แนบได้"); if (state !== "open") return fail("ห้องนี้ไม่เปิดให้ส่งแล้ว");
    const [rep] = await db.select().from(t.symptomReports).where(eq(t.symptomReports.userId, me.id)).orderBy(desc(t.symptomReports.createdAt)).limit(1);
    const [cu] = await db.select().from(t.teethCustoms).where(eq(t.teethCustoms.userId, me.id)).limit(1);
    if (!rep && !cu) return fail("ยังไม่มีข้อมูลใน Diagram — ไปบันทึกอาการที่หน้า Diagram ก่อน");
    const customs = (cu?.customs ?? {}) as Record<string, { missing?: boolean; sink?: number; tilt?: boolean; resto?: string }>;
    const missing = Object.entries(customs).filter(([, v]) => v?.missing).map(([k]) => Number(k)).sort((x, y) => x - y);
    const impacted = Object.entries(customs).filter(([, v]) => (v?.sink ?? 0) > 0 || v?.tilt).map(([k]) => Number(k));
    const resto = Object.entries(customs).filter(([, v]) => v?.resto && v.resto !== "none").map(([k, v]) => `${k}:${v.resto}`);
    const z = rep ? SEXTANTS.find((s) => s.id === rep.zone) : undefined;
    await db.insert(t.messages).values({ appointmentId: a.id, senderId: me.id, kind: "diagram", meta: { zone: rep?.zone ?? null, zoneLabel: z ? `${z.name} · ${z.th}` : null, tooth: rep?.toothNumber ?? null, symptoms: rep?.symptoms ?? [], pain: rep?.pain ?? null, note: rep?.note ?? null, missing, impacted, resto } });
    return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function endConsult(id: string): Promise<ActionResult> {
  try {
    const { a } = await openRoom(id); if (a.status !== "booked") return fail("จบการปรึกษาไปแล้ว");
    await db.update(t.appointments).set({ status: "completed", endedAt: new Date() }).where(eq(t.appointments.id, a.id));
    await db.insert(t.messages).values({ appointmentId: a.id, senderId: a.patientId, kind: "system", body: "จบการปรึกษาแล้ว" });
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
export async function submitReview(id: string, rating: number, comment: string): Promise<ActionResult> {
  try {
    const { me, a } = await openRoom(id); if (me.role !== "patient") return fail("เฉพาะผู้ป่วยที่รีวิวได้");
    const p = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000) }).safeParse({ rating, comment }); if (!p.success) return fail("กรุณาให้คะแนน 1–5 ดาว");
    if (a.status !== "completed") return fail("รีวิวได้หลังจบการปรึกษา");
    try { await db.insert(t.reviews).values({ appointmentId: a.id, patientId: me.id, doctorId: a.doctorId, rating: p.data.rating, comment: p.data.comment || null }); }
    catch { return fail("คุณรีวิวการปรึกษานี้ไปแล้ว"); }
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
