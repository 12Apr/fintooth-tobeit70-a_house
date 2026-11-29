"use server";
import { revalidatePath } from "next/cache";
import { and, asc, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { createCalendarEvent, deleteCalendarEvent, hasCalendar } from "@/lib/gcal";
import { MAX_BOOKING_DAYS, MIN_LEAD_MINUTES, addDays, bkkToDate, bkkToday } from "@/lib/time";
import { getAppointmentFor, slotsFor } from "@/lib/consult-server";
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/); const uuid = z.string().uuid();
const dbCode = (e: unknown) => { const x = e as { code?: string; cause?: { code?: string } }; return x?.code ?? x?.cause?.code; };
async function doctorOrNull(id: string) { const [d] = await db.select().from(t.doctorProfiles).where(and(eq(t.doctorProfiles.id, id), eq(t.doctorProfiles.status, "approved"))).limit(1); return d ?? null; }

export async function getSlots(doctorId: string, date: string): Promise<ActionResult<{ slots: { time: string; available: boolean }[]; calendar: boolean }>> {
  try {
    const me = await actionMe(["patient"]); const p = z.object({ d: uuid, date: isoDate }).safeParse({ d: doctorId, date }); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    const today = bkkToday(); if (date < today || date > addDays(today, MAX_BOOKING_DAYS)) return { ok: true, slots: [], calendar: false };
    const doc = await doctorOrNull(doctorId); if (!doc) return fail("ไม่พบหมอ");
    return { ok: true, slots: await slotsFor(doctorId, date, doc.slotMinutes, MIN_LEAD_MINUTES * 60_000), calendar: await hasCalendar(me.id) };
  } catch (e) { return fail(msg(e)); }
}
export async function getDoctorReviews(doctorId: string): Promise<ActionResult<{ items: { id: string; rating: number; comment: string; at: string; who: string }[] }>> {
  try {
    await actionMe(["patient"]); if (!uuid.safeParse(doctorId).success) return fail("ข้อมูลไม่ถูกต้อง");
    const rows = await db.select({ r: t.reviews, name: t.profiles.fullName }).from(t.reviews).leftJoin(t.profiles, eq(t.profiles.id, t.reviews.patientId)).where(eq(t.reviews.doctorId, doctorId)).orderBy(desc(t.reviews.createdAt)).limit(30);
    return { ok: true, items: rows.filter((x) => x.r.comment).map(({ r, name }) => ({ id: r.id, rating: r.rating, comment: r.comment ?? "", at: r.createdAt.toISOString(), who: name ? `${name.trim().slice(0, 1)}****` : "ผู้ใช้งาน" })) }; // reviewer masked
  } catch (e) { return fail(msg(e)); }
}
export async function bookAppointment(input: unknown): Promise<ActionResult<{ id: string; calendar: "added" | "not_connected" | "failed" }>> {
  try {
    const me = await actionMe(["patient"]);
    const p = z.object({ doctorId: uuid, date: isoDate, time: z.string().regex(/^\d{2}:\d{2}$/), reason: z.string().trim().max(500).optional() }).safeParse(input); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    if (!rateLimit(`book:${me.id}`, 6, 10 * 60_000)) return fail("จองบ่อยเกินไป กรุณารอสักครู่");
    const { doctorId, date, time, reason } = p.data;
    const doc = await doctorOrNull(doctorId); if (!doc) return fail("ไม่พบหมอ หรือหมอยังไม่เปิดรับการปรึกษา");
    const today = bkkToday(); if (date < today || date > addDays(today, MAX_BOOKING_DAYS)) return fail("วันที่ไม่อยู่ในช่วงที่จองได้");
    const slot = (await slotsFor(doctorId, date, doc.slotMinutes, MIN_LEAD_MINUTES * 60_000)).find((s) => s.time === time);
    if (!slot) return fail("เวลานี้ไม่อยู่ในตารางของหมอ"); if (!slot.available) return fail("เวลานี้ถูกจองแล้ว กรุณาเลือกเวลาอื่น");
    const startsAt = bkkToDate(date, time), endsAt = new Date(startsAt.getTime() + doc.slotMinutes * 60_000);
    let id: string;
    try { const [row] = await db.insert(t.appointments).values({ patientId: me.id, doctorId, startsAt, endsAt, reason: reason || null }).returning({ id: t.appointments.id }); id = row.id; }
    catch (e) { if (dbCode(e) === "23P01" || dbCode(e) === "23505") return fail("เวลานี้ถูกจองแล้ว หรือคุณมีนัดซ้อนกับช่วงเวลานี้"); throw e; } // DB exclusion constraint = race-proof
    const [dp] = await db.select({ n: t.profiles.fullName }).from(t.profiles).where(eq(t.profiles.id, doctorId)).limit(1);
    const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/consult/room/${id}`;
    const [pe, de] = await Promise.all([
      createCalendarEvent(me.id, { summary: `ปรึกษาทันตแพทย์ออนไลน์ — ${dp?.n ?? "หมอ"}`, description: `เข้าห้องปรึกษา: ${link}`, start: startsAt, end: endsAt }),
      createCalendarEvent(doctorId, { summary: "ปรึกษาผู้ป่วยออนไลน์ (FinTooth)", description: `เข้าห้องปรึกษา: ${link}`, start: startsAt, end: endsAt }),
    ]);
    await db.update(t.appointments).set({ patientGcalEventId: pe, doctorGcalEventId: de }).where(eq(t.appointments.id, id));
    revalidatePath("/", "layout");
    return { ok: true, id, calendar: pe ? "added" : (await hasCalendar(me.id)) ? "failed" : "not_connected" };
  } catch (e) { return fail(msg(e)); }
}
export async function cancelAppointment(id: string): Promise<ActionResult> {
  try {
    const me = await actionMe(["patient", "doctor"]); if (!uuid.safeParse(id).success) return fail("ข้อมูลไม่ถูกต้อง");
    const a = await getAppointmentFor(id, me.id); if (!a || a.status !== "booked" || a.startsAt.getTime() < Date.now()) return fail("ยกเลิกไม่ได้");
    await db.update(t.appointments).set({ status: "cancelled", endedAt: new Date() }).where(eq(t.appointments.id, id));
    await Promise.all([deleteCalendarEvent(a.patientId, a.patientGcalEventId), deleteCalendarEvent(a.doctorId, a.doctorGcalEventId)]);
    revalidatePath("/", "layout"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}
/** For the 15-minute in-app reminder. */
export async function getNextAppointment(): Promise<{ id: string; startsAt: string; endsAt: string; withName: string } | null> {
  try {
    const me = await actionMe(["patient", "doctor"]);
    const mine = me.role === "patient" ? t.appointments.patientId : t.appointments.doctorId; const other = me.role === "patient" ? t.appointments.doctorId : t.appointments.patientId;
    const [r] = await db.select({ a: t.appointments, n: t.profiles.fullName }).from(t.appointments).leftJoin(t.profiles, eq(t.profiles.id, other))
      .where(and(eq(mine, me.id), eq(t.appointments.status, "booked"), gt(t.appointments.endsAt, new Date()))).orderBy(asc(t.appointments.startsAt)).limit(1);
    return r ? { id: r.a.id, startsAt: r.a.startsAt.toISOString(), endsAt: r.a.endsAt.toISOString(), withName: r.n ?? "" } : null;
  } catch { return null; }
}
