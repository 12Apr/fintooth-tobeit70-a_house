"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Award, CalendarPlus, CheckCircle2, GraduationCap, Loader2, Share2, Stethoscope } from "lucide-react";
import { Avatar, Badge, Empty, Stars } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { bookAppointment, getDoctorReviews, getSlots } from "@/actions/consult";
import { googleStart } from "@/actions/auth";
import { addDays, bkkToday } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { DoctorCardData } from "@/lib/consult-server";
const MIN_REVIEWS_FEATURED = 25;

function DoctorCard({ d, onOpen, featured }: { d: DoctorCardData; onOpen: () => void; featured?: boolean }) {
  return (
    <button onClick={onOpen} className={cn("group flex w-full gap-4 rounded-[var(--radius-card)] border bg-white p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-primary-300", featured ? "border-primary-300 ring-1 ring-primary-100" : "border-line")}>
      <Avatar src={d.avatarUrl} name={d.name} className="h-20 w-20 shrink-0 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2"><p className="truncate text-lg font-semibold">{d.name}</p>{featured && <Badge tone="warn"><Award className="h-3 w-3" />แนะนำ</Badge>}</div>
        <div className="mt-0.5 flex items-center gap-2 text-sm"><Stars value={d.rating} /><span className="font-semibold">{d.reviewCount ? d.rating.toFixed(1) : "ใหม่"}</span><span className="text-ink-soft">({d.reviewCount} รีวิว)</span></div>
        <p className="mt-1.5 line-clamp-1 flex items-center gap-1.5 text-sm text-ink-soft"><Stethoscope className="h-3.5 w-3.5 shrink-0" />ประสบการณ์ {d.experienceYears != null ? `${d.experienceYears} ปี` : "—"}</p>
        <p className="line-clamp-1 flex items-center gap-1.5 text-sm text-ink-soft"><GraduationCap className="h-3.5 w-3.5 shrink-0" />{d.education || "—"}</p>
      </div>
    </button>
  );
}
type Review = { id: string; rating: number; comment: string; at: string; who: string };

function Booking({ d, onBack, onDone }: { d: DoctorCardData; onBack: () => void; onDone: () => void }) {
  const today = bkkToday(); const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const [date, setDate] = React.useState(today); const [slots, setSlots] = React.useState<{ time: string; available: boolean }[] | null>(null);
  const [time, setTime] = React.useState(""); const [reason, setReason] = React.useState(""); const [pending, start] = React.useTransition(); const [err, setErr] = React.useState("");
  const [result, setResult] = React.useState<null | { id: string; calendar: "added" | "not_connected" | "failed" }>(null);
  React.useEffect(() => { let live = true; setSlots(null); setTime(""); getSlots(d.id, date).then((r) => { if (live) setSlots(r.ok ? r.slots : []); }); return () => { live = false; }; }, [d.id, date]);
  if (result) return (
    <div className="space-y-4 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-ok" /><h3 className="text-xl font-semibold">จองสำเร็จ</h3><p className="text-sm text-ink-soft">{date} เวลา {time} น. กับ {d.name}</p>
      {result.calendar === "added" ? <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">เพิ่มลง Google Calendar ของคุณแล้ว และจะเตือนก่อนเริ่ม 15 นาที</p> : (
        <div className="rounded-xl bg-primary-50 p-3 text-sm text-primary-900"><p>{result.calendar === "failed" ? "เพิ่มลงปฏิทินไม่สำเร็จ" : "ยังไม่ได้เชื่อม Google Calendar"} — ระบบยังเตือนในแอปก่อนเริ่ม 15 นาที</p>
          <form action={googleStart.bind(null, "login")}><Button type="submit" variant="soft" size="sm" className="mt-2">เชื่อม Google Calendar</Button></form></div>
      )}
      <div className="flex gap-3"><Button variant="outline" className="flex-1" onClick={onDone}>ปิด</Button><Link href={`/consult/room/${result.id}`} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary-600 font-medium text-white">ไปที่ห้องปรึกษา</Link></div>
    </div>
  );
  return (
    <div className="space-y-5">
      <div><p className="mb-2 text-sm font-medium">เลือกวัน</p>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="วัน">
          {days.map((x) => { const dt = new Date(`${x}T00:00:00Z`); return (
            <button key={x} role="radio" aria-checked={date === x} onClick={() => setDate(x)} className={cn("flex h-[4.5rem] w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 transition", date === x ? "border-primary-600 bg-primary-600 text-white" : "border-line bg-white hover:border-primary-300")}>
              <span className="text-xs opacity-80">{dt.toLocaleDateString("th-TH", { weekday: "short", timeZone: "UTC" })}</span><span className="text-xl font-bold">{dt.getUTCDate()}</span><span className="text-[10px] opacity-80">{dt.toLocaleDateString("th-TH", { month: "short", timeZone: "UTC" })}</span></button>); })}
        </div></div>
      <div><p className="mb-2 text-sm font-medium">เลือกเวลา <span className="font-normal text-ink-soft">(เวลาที่ถูกจองแล้วจะกดไม่ได้)</span></p>
        {slots === null ? <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary-600" /></div>
          : slots.length === 0 ? <p className="rounded-xl bg-primary-50 p-4 text-center text-sm text-ink-soft">หมอไม่ได้เปิดรับในวันนี้ ลองเลือกวันอื่น</p> : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="เวลา">
            {slots.map((s) => <button key={s.time} role="radio" aria-checked={time === s.time} disabled={!s.available} onClick={() => setTime(s.time)} className={cn("h-11 rounded-xl border-2 text-[15px] font-medium tabular-nums transition", !s.available ? "cursor-not-allowed border-transparent bg-slate-100 text-slate-400 line-through" : time === s.time ? "border-primary-600 bg-primary-600 text-white" : "border-line bg-white hover:border-primary-300")}>{s.time}</button>)}
          </div>)}</div>
      <label className="block"><span className="mb-1.5 block text-sm font-medium">อาการ / สิ่งที่อยากปรึกษา (ไม่บังคับ)</span><Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="เช่น ปวดฟันกรามล่างซ้ายมา 3 วัน" /></label>
      {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-danger">{err}</p>}
      <div className="flex gap-3"><Button variant="outline" onClick={onBack}>ย้อนกลับ</Button>
        <Button className="flex-1" disabled={!time || pending} onClick={() => start(async () => {
          setErr(""); const r = await bookAppointment({ doctorId: d.id, date, time, reason });
          if (!r.ok) { setErr(r.error); const s = await getSlots(d.id, date); if (s.ok) setSlots(s.slots); setTime(""); return; }
          setResult({ id: r.id, calendar: r.calendar });
        })}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}ยืนยันการจอง</Button></div>
    </div>
  );
}
function DoctorDialog({ d, onClose }: { d: DoctorCardData | null; onClose: () => void }) {
  const toast = useToast(); const [booking, setBooking] = React.useState(false); const [reviews, setReviews] = React.useState<Review[] | null>(null);
  React.useEffect(() => { setBooking(false); setReviews(null); if (d) getDoctorReviews(d.id).then((r) => setReviews(r.ok ? r.items : [])); }, [d]);
  const share = async () => { if (!d) return; const url = `${location.origin}/consult?doctor=${d.id}`;
    try { if (navigator.share) await navigator.share({ title: d.name, text: `โปรไฟล์ ${d.name} บน FinTooth`, url }); else { await navigator.clipboard.writeText(url); toast("คัดลอกลิงก์โปรไฟล์แล้ว"); } } catch { /* cancelled */ } };
  return (
    <Dialog open={!!d} onClose={onClose} title={booking ? `จองปรึกษา ${d?.name ?? ""}` : "โปรไฟล์ทันตแพทย์"}>
      {d && (booking ? <Booking d={d} onBack={() => setBooking(false)} onDone={onClose} /> : (
        <div className="space-y-5">
          <div className="flex items-center gap-4"><Avatar src={d.avatarUrl} name={d.name} className="h-24 w-24 rounded-3xl" />
            <div><p className="text-xl font-bold">{d.name}</p><div className="mt-1 flex items-center gap-2"><Stars value={d.rating} size={18} /><span className="font-semibold">{d.reviewCount ? d.rating.toFixed(1) : "ใหม่"}</span></div><p className="text-sm text-ink-soft">{d.reviewCount} รีวิว</p></div></div>
          <dl className="grid gap-3 rounded-2xl bg-primary-50 p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-soft">ประสบการณ์ทำงาน</dt><dd className="font-medium">{d.experienceYears != null ? `${d.experienceYears} ปี` : "—"}</dd>{d.experienceText && <dd className="mt-0.5 text-ink-soft">{d.experienceText}</dd>}</div>
            <div><dt className="text-ink-soft">วุฒิการศึกษา</dt><dd className="font-medium">{d.education || "—"}</dd></div>
          </dl>
          {d.bio && <p className="text-sm leading-relaxed text-ink-soft">{d.bio}</p>}
          <div><p className="mb-2 font-semibold">รีวิวจากผู้เคยปรึกษา</p>
            {reviews === null ? <Loader2 className="h-5 w-5 animate-spin text-primary-600" /> : reviews.length === 0 ? <p className="text-sm text-ink-soft">ยังไม่มีรีวิวข้อความ</p> : (
              <ul className="max-h-56 space-y-3 overflow-y-auto pr-1">{reviews.map((r) => <li key={r.id} className="rounded-xl border border-line p-3 text-sm"><div className="flex items-center justify-between"><Stars value={r.rating} size={14} /><span className="text-xs text-ink-soft">{r.who}</span></div><p className="mt-1">{r.comment}</p></li>)}</ul>)}</div>
          <div className="flex gap-3"><Button variant="outline" onClick={share}><Share2 className="h-4 w-4" />แชร์โปรไฟล์</Button><Button className="flex-1" onClick={() => setBooking(true)}><CalendarPlus className="h-4 w-4" />จองปรึกษาออนไลน์</Button></div>
        </div>
      ))}
    </Dialog>
  );
}
export function DoctorBrowser({ doctors }: { doctors: DoctorCardData[] }) {
  const sp = useSearchParams(); const router = useRouter(); const [open, setOpen] = React.useState<DoctorCardData | null>(null);
  React.useEffect(() => { const id = sp.get("doctor"); if (id) setOpen(doctors.find((x) => x.id === id) ?? null); }, [sp, doctors]);
  const featured = doctors.filter((d) => d.reviewCount > MIN_REVIEWS_FEATURED - 1).sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  const rest = doctors.filter((d) => !featured.includes(d));
  const close = () => { setOpen(null); if (sp.get("doctor")) router.replace("/consult"); };
  if (!doctors.length) return <Empty icon={<Stethoscope className="h-10 w-10" />} title="ยังไม่มีทันตแพทย์เปิดรับปรึกษา" sub="กลับมาดูอีกครั้งเร็วๆ นี้" />;
  return (
    <div className="space-y-8">
      {featured.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Award className="h-5 w-5 text-amber-500" />แนะนำ — รีวิวดีที่สุด (มากกว่า {MIN_REVIEWS_FEATURED} รีวิว)</h2><div className="grid gap-4 md:grid-cols-2">{featured.map((d) => <DoctorCard key={d.id} d={d} featured onOpen={() => setOpen(d)} />)}</div></section>}
      {rest.length > 0 && <section><h2 className="mb-3 text-lg font-semibold">ทันตแพทย์ทั้งหมด</h2><div className="grid gap-4 md:grid-cols-2">{rest.map((d) => <DoctorCard key={d.id} d={d} onOpen={() => setOpen(d)} />)}</div></section>}
      <DoctorDialog d={open} onClose={close} />
    </div>
  );
}
