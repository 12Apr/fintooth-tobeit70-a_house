"use client";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/bits";
import { useToast } from "@/components/ui/toast";
import { saveDoctorProfile } from "@/actions/doctor";
import { cn } from "@/lib/utils";
type Av = { weekday: number; start: string; end: string };
type Init = { fullName: string; license: string; specialty: string; years: number; experienceText: string; education: string; bio: string; slotMinutes: number; availability: Av[] };
const DAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
export function DoctorProfileForm({ initial }: { initial: Init }) {
  const toast = useToast(); const [p, start] = React.useTransition(); const [f, setF] = React.useState(initial);
  const [av, setAv] = React.useState<Av[]>(initial.availability.length ? initial.availability : [1, 2, 3, 4, 5].map((w) => ({ weekday: w, start: "09:00", end: "17:00" })));
  const set = <K extends keyof Init>(k: K, v: Init[K]) => setF((s) => ({ ...s, [k]: v }));
  const missing = [!f.fullName.trim() && "ชื่อ-นามสกุล", !f.license.trim() && "เลขใบประกอบ", !f.specialty.trim() && "ความเชี่ยวชาญ", !f.education.trim() && "วุฒิการศึกษา"].filter(Boolean) as string[];
  const day = (w: number) => av.find((x) => x.weekday === w);
  const toggle = (w: number) => setAv(day(w) ? av.filter((x) => x.weekday !== w) : [...av, { weekday: w, start: "09:00", end: "17:00" }]);
  const upd = (w: number, k: "start" | "end", v: string) => setAv(av.map((x) => (x.weekday === w ? { ...x, [k]: v } : x)));
  return (
    <Card className="space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ชื่อ-นามสกุล (ที่แสดงให้ผู้ป่วย) *"><Input value={f.fullName} maxLength={120} onChange={(e) => set("fullName", e.target.value)} /></Field>
        <Field label="เลขใบประกอบวิชาชีพ" hint="แอดมินใช้ตรวจสอบ ไม่แสดงต่อผู้ป่วย"><Input value={f.license} maxLength={30} onChange={(e) => set("license", e.target.value)} /></Field>
        <Field label="ความเชี่ยวชาญ *" hint="จำเป็น"><Input value={f.specialty} maxLength={120} onChange={(e) => set("specialty", e.target.value)} placeholder="เช่น ทันตกรรมทั่วไป, ศัลยกรรมช่องปาก" /></Field>
        <Field label="ประสบการณ์ (ปี)"><Input inputMode="numeric" value={f.years} onChange={(e) => set("years", Math.max(0, Math.min(70, Number(e.target.value.replace(/\D/g, "")) || 0)))} /></Field>
      </div>
      <Field label="ประสบการณ์ทำงาน"><Textarea rows={2} value={f.experienceText} maxLength={1000} onChange={(e) => set("experienceText", e.target.value)} /></Field>
      <Field label="วุฒิการศึกษา *" hint="จำเป็น เช่น ทพ.บ. จุฬาลงกรณ์มหาวิทยาลัย"><Textarea rows={2} value={f.education} maxLength={500} onChange={(e) => set("education", e.target.value)} /></Field>
      <Field label="แนะนำตัว"><Textarea rows={3} value={f.bio} maxLength={1500} onChange={(e) => set("bio", e.target.value)} /></Field>
      <Field label="ความยาวต่อนัด"><Select value={f.slotMinutes} onChange={(e) => set("slotMinutes", Number(e.target.value))}>{[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} นาที</option>)}</Select></Field>
      <div className="space-y-2"><p className="text-sm font-medium">วัน-เวลาที่รับปรึกษา</p>
        <div className="flex gap-1.5">{DAYS.map((l, w) => <button key={w} type="button" aria-pressed={!!day(w)} onClick={() => toggle(w)} className={cn("h-10 w-10 rounded-full border text-sm font-medium", day(w) ? "border-primary-600 bg-primary-600 text-white" : "border-line")}>{l}</button>)}</div>
        {av.slice().sort((a, b) => a.weekday - b.weekday).map((x) => <div key={x.weekday} className="flex items-center gap-2 text-sm"><span className="w-8 font-medium">{DAYS[x.weekday]}</span><Input type="time" value={x.start} onChange={(e) => upd(x.weekday, "start", e.target.value)} className="w-32" />–<Input type="time" value={x.end} onChange={(e) => upd(x.weekday, "end", e.target.value)} className="w-32" /></div>)}</div>
      {missing.length > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">กรอกให้ครบก่อนส่งให้แอดมินตรวจสอบ: {missing.join(", ")}</p>}
      <Button className="w-full" disabled={p || missing.length > 0} onClick={() => start(async () => { const r = await saveDoctorProfile({ ...f, availability: av }); toast(r.ok ? (r.status === "pending" ? "ส่งให้แอดมินตรวจสอบแล้ว" : "บันทึกแล้ว") : r.error, r.ok ? "ok" : "error"); })}>บันทึกและส่งตรวจสอบ</Button>
    </Card>
  );
}