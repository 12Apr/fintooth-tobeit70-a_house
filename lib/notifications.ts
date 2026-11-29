import "server-only";
import { and, asc, eq, gt, lt } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { daysUntil } from "@/lib/utils";
import type { PassportData } from "@/lib/passport";
export type Notice = { id: string; kind: "appointment" | "checkup" | "insurance" | "todo"; title: string; body: string; daysLeft: number; href?: string; cta?: string; startsAt?: string };

export async function getNotices(userId: string, p: PassportData | null): Promise<Notice[]> {
  const out: Notice[] = []; const now = new Date();
  const appts = await db.select({ id: t.appointments.id, startsAt: t.appointments.startsAt, doctor: t.profiles.fullName }).from(t.appointments)
    .leftJoin(t.profiles, eq(t.profiles.id, t.appointments.doctorId))
    .where(and(eq(t.appointments.patientId, userId), eq(t.appointments.status, "booked"), gt(t.appointments.endsAt, now), lt(t.appointments.startsAt, new Date(now.getTime() + 14 * 86400000))))
    .orderBy(asc(t.appointments.startsAt)).limit(5);
  for (const a of appts) out.push({ id: `appt-${a.id}`, kind: "appointment", daysLeft: daysUntil(a.startsAt), startsAt: a.startsAt.toISOString(),
    title: `นัดปรึกษา ${a.doctor ?? "ทันตแพทย์"}`, body: "ระบบจะเตือนก่อนเริ่ม 15 นาที และส่ง Passport ให้หมอเมื่อเข้าห้องแชท", href: `/consult/room/${a.id}`, cta: "เข้าห้องปรึกษา" });
  if (p?.lastDentalCheck) {
    const next = new Date(`${p.lastDentalCheck}T00:00:00Z`); next.setUTCMonth(next.getUTCMonth() + 6);
    const d = daysUntil(next.toISOString().slice(0, 10));
    if (d <= 30) out.push({ id: "checkup", kind: "checkup", daysLeft: d, title: d < 0 ? "เลยกำหนดตรวจฟันประจำ 6 เดือนแล้ว" : "ใกล้ถึงวันตรวจฟันประจำ 6 เดือน",
      body: "การตรวจและขูดหินปูนสม่ำเสมอช่วยป้องกันฟันผุและเหงือกอักเสบ", href: "/clinics", cta: "หาคลินิกใกล้ฉัน" });
  } else out.push({ id: "todo-check", kind: "todo", daysLeft: 999, title: "ยังไม่ได้บันทึกวันตรวจฟันครั้งล่าสุด", body: "บันทึกไว้เพื่อให้ระบบเตือนเมื่อใกล้ครบ 6 เดือน", href: "/passport", cta: "ไปที่ Passport" });
  if (p?.insuranceResetDate) {
    const d = daysUntil(p.insuranceResetDate); const left = p.annualLimit != null ? Math.max(0, p.annualLimit - (p.usedAmount ?? 0)) : null;
    if (d >= 0 && d <= 45) out.push({ id: "insurance", kind: "insurance", daysLeft: d, title: "ใกล้ถึงวันรีเซ็ตสิทธิประกันสุขภาพ",
      body: left != null && left > 0 ? `ยังเหลือสิทธิ์ ฿${left.toLocaleString("th-TH")} ใช้ให้คุ้มก่อนสิทธิ์รีเซ็ต` : "ตรวจสอบสิทธิ์ที่เหลือก่อนวันรีเซ็ต", href: "/passport", cta: "ดูประกันสุขภาพ" });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}
