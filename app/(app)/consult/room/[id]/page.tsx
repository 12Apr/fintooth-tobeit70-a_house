import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import { db, t } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { getAppointmentFor, roomState } from "@/lib/consult-server";
import { Room } from "@/components/consult/room";
import { fmtDateTime } from "@/lib/utils";
import { Avatar, Empty } from "@/components/ui/bits";
export const metadata: Metadata = { title: "ห้องปรึกษา" };
export default async function RoomPage({ params }: { params: { id: string } }) {
  const me = await requireMe(["patient", "doctor"]);
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) notFound();
  const a = await getAppointmentFor(params.id, me.id); if (!a) notFound();
  const otherId = me.role === "patient" ? a.doctorId : a.patientId;
  const [other] = await db.select({ name: t.profiles.fullName, avatar: t.profiles.avatarUrl }).from(t.profiles).where(eq(t.profiles.id, otherId)).limit(1);
  const state = roomState(a);
  if (state === "cancelled") return <Empty title="การนัดนี้ถูกยกเลิกแล้ว" />;
  const rows = state === "early" ? [] : await db.select().from(t.messages).where(eq(t.messages.appointmentId, a.id)).orderBy(asc(t.messages.createdAt)).limit(500);
  const [rev] = await db.select({ id: t.reviews.id }).from(t.reviews).where(eq(t.reviews.appointmentId, a.id)).limit(1);
  return (
    <div className="-mx-4 -my-6 sm:-mx-6">
      <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
        <Link href={me.role === "patient" ? "/consult/appointments" : "/doctor"} aria-label="กลับ" className="rounded-full p-2 hover:bg-primary-50"><ChevronLeft className="h-5 w-5" /></Link>
        <Avatar src={other?.avatar} name={other?.name} className="h-10 w-10" />
        <div className="min-w-0"><p className="truncate font-semibold">{other?.name ?? (me.role === "patient" ? "ทันตแพทย์" : "ผู้ป่วย")}</p><p className="text-xs text-ink-soft">{fmtDateTime(a.startsAt)}</p></div>
      </div>
      <Room appointmentId={a.id} meId={me.id} role={me.role === "doctor" ? "doctor" : "patient"} otherName={other?.name ?? ""} startsAt={a.startsAt.toISOString()} endsAt={a.endsAt.toISOString()}
        initialState={state} status={a.status} reviewed={!!rev}
        initial={rows.map((m) => ({ id: m.id, senderId: m.senderId, kind: m.kind, body: m.body, mediaPath: m.mediaPath, meta: m.meta, createdAt: m.createdAt.toISOString() }))} />
    </div>
  );
}
