import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { CalendarX2 } from "lucide-react";
import { db, t } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { Avatar, Badge, Card, Empty, PageTitle } from "@/components/ui/bits";
import { buttonVariants } from "@/components/ui/button";
import { CancelButton } from "@/components/consult/cancel-button";
import { fmtDateTime } from "@/lib/utils";
export const metadata: Metadata = { title: "การนัดหมายของฉัน" };
export default async function AppointmentsPage() {
  const me = await requireMe(["patient"]);
  const rows = await db.select({ a: t.appointments, name: t.profiles.fullName, avatar: t.profiles.avatarUrl }).from(t.appointments).leftJoin(t.profiles, eq(t.profiles.id, t.appointments.doctorId)).where(eq(t.appointments.patientId, me.id)).orderBy(desc(t.appointments.startsAt)).limit(50);
  const tone = { booked: "primary", completed: "ok", cancelled: "muted" } as const; const text = { booked: "นัดไว้", completed: "เสร็จสิ้น", cancelled: "ยกเลิก" } as const;
  return (<><PageTitle title="การนัดหมายของฉัน" />
    {rows.length === 0 ? <Empty icon={<CalendarX2 className="h-10 w-10" />} title="ยังไม่มีการนัด" sub="จองปรึกษาหมอได้ที่เมนูปรึกษาออนไลน์" /> : (
      <ul className="space-y-3">{rows.map(({ a, name, avatar }) => (
        <li key={a.id}><Card className="flex flex-wrap items-center gap-4 p-4"><Avatar src={avatar} name={name} className="h-14 w-14" />
          <div className="min-w-0 flex-1"><p className="font-semibold">{name ?? "ทันตแพทย์"}</p><p className="text-sm text-ink-soft">{fmtDateTime(a.startsAt)}</p></div><Badge tone={tone[a.status]}>{text[a.status]}</Badge>
          <div className="flex items-center gap-2">{a.status !== "cancelled" && <Link href={`/consult/room/${a.id}`} className={buttonVariants({ variant: a.status === "booked" ? "primary" : "soft", size: "sm" })}>{a.status === "booked" ? "เข้าห้อง" : "ดูแชท / รีวิว"}</Link>}
            {a.status === "booked" && a.startsAt.getTime() > Date.now() && <CancelButton id={a.id} />}</div></Card></li>))}</ul>)}</>);
}
