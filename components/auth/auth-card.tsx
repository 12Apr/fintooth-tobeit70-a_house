"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Stethoscope, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { googleStart, signInEmail, signUpEmail } from "@/actions/auth";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9Z" />
  </svg>
);
type Tab = "login" | "signup"; type Role = "patient" | "doctor";

export function AuthCard({ initialError }: { initialError?: string }) {
  const noAccount = initialError === "no_account";
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>(noAccount ? "signup" : "login");
  const [role, setRole] = React.useState<Role>("patient");
  const [pending, start] = React.useTransition();
  const [err, setErr] = React.useState(noAccount ? "ไม่มีอีเมลนี้ในระบบ กรุณาสมัครสมาชิกก่อน" : initialError === "rate" ? "ลองใหม่ภายหลัง" : initialError ? "เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่" : "");
  const [info, setInfo] = React.useState("");
  const [agree, setAgree] = React.useState(false);
  const [f, setF] = React.useState({ fullName: "", email: "", password: "", licenseNumber: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setInfo("");
    if (!agree) return setErr("กรุณายอมรับข้อกำหนดการใช้งานและนโยบายความเป็นส่วนตัวก่อน");
    start(async () => {
      if (tab === "login") {
        const r = await signInEmail({ email: f.email, password: f.password });
        if (!r.ok) return setErr(r.error); router.refresh(); router.replace("/");
      } else {
        const r = await signUpEmail({ ...f, role });
        if (!r.ok) return setErr(r.error);
        if (r.needsConfirm) setInfo("ส่งลิงก์ยืนยันไปที่อีเมลแล้ว กรุณากดลิงก์เพื่อเข้าใช้งาน"); else { router.refresh(); router.replace("/"); }
      }
    });
  };
  return (
    <div className="w-full max-w-md">
      <div role="tablist" className="mb-6 grid grid-cols-2 rounded-2xl bg-primary-100 p-1">
        {(["login", "signup"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setErr(""); setInfo(""); }}
            className={cn("h-11 rounded-xl text-[15px] font-medium transition", tab === t ? "bg-white text-primary-800 shadow-sm" : "text-primary-700/70")}>
            {t === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
          </button>
        ))}
      </div>
      {tab === "signup" && (
        <fieldset className="mb-5">
          <legend className="mb-2 text-sm font-medium">คุณคือใคร?</legend>
          <div className="grid grid-cols-2 gap-3">
            {([{ v: "patient", icon: User, title: "ผู้ใช้ทั่วไป", sub: "ดูแลสุขภาพฟัน" }, { v: "doctor", icon: Stethoscope, title: "คุณหมอ", sub: "รับปรึกษาออนไลน์" }] as const).map(({ v, icon: Icon, title, sub }) => (
              <button key={v} type="button" aria-pressed={role === v} onClick={() => setRole(v)}
                className={cn("rounded-2xl border-2 p-4 text-left transition", role === v ? "border-primary-600 bg-primary-50" : "border-line bg-white hover:border-primary-300")}>
                <Icon className={cn("mb-2 h-6 w-6", role === v ? "text-primary-600" : "text-ink-soft")} />
                <span className="block font-semibold">{title}</span><span className="block text-xs text-ink-soft">{sub}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <label className={cn("mb-4 flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition", agree ? "border-primary-400 bg-primary-50" : "border-line bg-white")}>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--color-primary-600)]" />
        <span>ฉันได้อ่านและยอมรับ <Link href="/terms" target="_blank" className="font-medium text-primary-700 underline">ข้อกำหนดการใช้งาน</Link> และ <Link href="/privacy" target="_blank" className="font-medium text-primary-700 underline">นโยบายความเป็นส่วนตัว</Link> รวมถึงการจัดเก็บข้อมูลสุขภาพของฉันตามที่ระบุ</span>
      </label>
      <form onSubmit={submit} className="space-y-4">
        {tab === "signup" && <Field label="ชื่อ - นามสกุล"><Input value={f.fullName} onChange={set("fullName")} autoComplete="name" required maxLength={120} /></Field>}
        <Field label="อีเมล"><Input type="email" value={f.email} onChange={set("email")} autoComplete="email" required inputMode="email" /></Field>
        <Field label="รหัสผ่าน" hint={tab === "signup" ? "อย่างน้อย 8 ตัวอักษร" : undefined}>
          <Input type="password" value={f.password} onChange={set("password")} required minLength={tab === "signup" ? 8 : 1} autoComplete={tab === "signup" ? "new-password" : "current-password"} /></Field>
        {tab === "signup" && role === "doctor" && (
          <Field label="เลขใบประกอบวิชาชีพทันตแพทย์" hint="ทีมงานจะตรวจสอบก่อนเปิดให้ผู้ใช้จองปรึกษากับคุณ"><Input value={f.licenseNumber} onChange={set("licenseNumber")} required maxLength={32} autoComplete="off" /></Field>
        )}
        {err && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-danger">{err}</p>}
        {info && <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending || !agree}>{pending && <Loader2 className="h-4 w-4 animate-spin" />}{tab === "login" ? "เข้าสู่ระบบ" : "สร้างบัญชี"}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-ink-soft"><span className="h-px flex-1 bg-line" />หรือ<span className="h-px flex-1 bg-line" /></div>
      <form action={googleStart.bind(null, tab === "signup" ? role : "login")}>
        <Button type="submit" variant="outline" size="lg" className="w-full" disabled={!agree}><GoogleIcon />{tab === "signup" ? `สมัครด้วย Google (${role === "doctor" ? "คุณหมอ" : "ผู้ใช้ทั่วไป"})` : "เข้าสู่ระบบด้วย Google"}</Button>
      </form>
      {tab === "signup" && role === "doctor" && <p className="mt-2 text-xs text-ink-soft">สมัครด้วย Google ได้เลย แล้วไปกรอกเลขใบประกอบในหน้าระบบของหมออีกครั้ง</p>}
      <p className="mt-5 text-center text-xs text-ink-soft">เมื่อเข้าใช้งาน แสดงว่าคุณยินยอมให้ระบบจัดเก็บข้อมูลสุขภาพอย่างปลอดภัยตามนโยบายความเป็นส่วนตัว (PDPA)</p>
    </div>
  );
}