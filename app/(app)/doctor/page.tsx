import Link from "next/link";
import { and, asc, eq, gte } from "drizzle-orm";
import { Clock, ShieldAlert, ShieldCheck, Video } from "lucide-react";
import { db, t } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { Badge, Card } from "@/components/ui/bits";
import { DoctorProfileForm } from "@/components/doctor/profile-form";
import { fmtDateTime } from "@/lib/utils";
export const metadata = { title: "ระบบของหมอ" };
export default async function Page() {
  const me = await requireMe(["doctor"]);
  const [[d], av, appts] = await Promise.all([
    db.select().from(t.doctorProfiles).where(eq(t.doctorProfiles.id, me.id)).limit(1),
    db.select().from(t.doctorAvailability).where(eq(t.doctorAvailability.doctorId, me.id)),
    db.select({ a: t.appointments, name: t.profiles.fullName }).from(t.appointments).innerJoin(t.profiles, eq(t.profiles.id, t.appointments.patientId))
      .where(and(eq(t.appointments.doctorId, me.id), eq(t.appointments.status, "booked"), gte(t.appointments.endsAt, new Date(Date.now() - 30 * 60_000)))).orderBy(asc(t.appointments.startsAt)).limit(30),
  ]);
  const profileDone = !!(d?.specialty?.trim() && d?.education?.trim() && d?.licenseNumber?.trim());
  const status = d?.status === "pending" && !profileDone ? "incomplete" : d?.status ?? "incomplete"; // signed up with only a licence: still must complete the profile
  const banner = { incomplete: ["warn", "กรอกเลขใบประกอบวิชาชีพและข้อมูลโปรไฟล์ เพื่อส่งให้แอดมินตรวจสอบ", ShieldAlert], pending: ["warn", "รอแอดมินตรวจสอบเลขใบประกอบ — ยังไม่แสดงในหน้าปรึกษาออนไลน์", Clock],
    approved: ["ok", "อนุมัติแล้ว — โปรไฟล์ของคุณแสดงในหน้าปรึกษาออนไลน์", ShieldCheck], rejected: ["danger", `ไม่ผ่านการตรวจสอบ: ${d?.rejectedReason ?? ""} — แก้ไขแล้วส่งใหม่ได้`, ShieldAlert] } as const;
  const [tone, text, Icon] = banner[status];
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <Card className="flex items-center gap-3 p-4"><Icon className="h-6 w-6 shrink-0" /><p className="flex-1 text-sm font-medium">{text}</p><Badge tone={tone}>{status}</Badge></Card>
      {status === "approved" && (
        <section className="space-y-2"><h2 className="text-lg font-semibold">นัดหมายที่จะถึง</h2>
          {appts.length === 0 ? <p className="text-sm text-ink-soft">ยังไม่มีนัดหมาย</p> : appts.map(({ a, name }) => (
            <Card key={a.id} className="flex items-center justify-between gap-3 p-4"><div><p className="font-semibold">{name ?? "ผู้ป่วย"}</p><p className="text-sm text-ink-soft">{fmtDateTime(a.startsAt)}{a.reason ? ` · ${a.reason}` : ""}</p></div>
              <Link href={`/consult/room/${a.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-medium text-white"><Video className="h-4 w-4" />เข้าห้อง</Link></Card>))}
        </section>)}
      <section><h2 className="mb-2 text-lg font-semibold">โปรไฟล์และเวลาทำการ</h2>
        <DoctorProfileForm initial={{ fullName: me.fullName ?? "", license: d?.licenseNumber ?? "", specialty: d?.specialty ?? "", years: d?.experienceYears ?? 0, experienceText: d?.experienceText ?? "", education: d?.education ?? "", bio: d?.bio ?? "", slotMinutes: d?.slotMinutes ?? 30,
          availability: av.map((x) => ({ weekday: x.weekday, start: x.startTime.slice(0, 5), end: x.endTime.slice(0, 5) })) }} /></section>
    </div>
  );
}