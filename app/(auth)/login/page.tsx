import type { Metadata } from "next";
import { CalendarCheck, ShieldCheck, Stethoscope } from "lucide-react";
import { AuthCard } from "@/components/auth/auth-card";
import { Logo } from "@/components/brand/logo";
export const metadata: Metadata = { title: "เข้าสู่ระบบ" };
const POINTS = [
  { I: ShieldCheck, text: "ข้อมูลสุขภาพเข้ารหัสทุกชั้น ส่งให้หมอเฉพาะเท่าที่จำเป็น" },
  { I: Stethoscope, text: "ปรึกษาหมอผ่านแชท เสียง และวิดีโอ" },
  { I: CalendarCheck, text: "จองแล้วเข้า Google Calendar ให้ทันที พร้อมเตือนก่อน 15 นาที" },
];
export default function LoginPage({ searchParams }: { searchParams: { error?: string } }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-primary-800 via-primary-700 to-primary-500 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-cream/20 blur-3xl" />
        <div className="relative inline-flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white"><Logo text={false} size={34} /></span><span className="text-2xl font-bold">FinTooth</span></div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight">ฟันดี เริ่มจากข้อมูลที่ครบและปลอดภัย</h1>
          <p className="mt-4 text-primary-100">เก็บประวัติสุขภาพ ปรึกษาทันตแพทย์ และหาคลินิกใกล้คุณ ในที่เดียว</p>
          <ul className="mt-8 space-y-4 text-sm">{POINTS.map(({ I, text }) => <li key={text} className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-white/15"><I className="h-5 w-5" /></span>{text}</li>)}</ul>
        </div>
        <p className="relative text-xs text-primary-200">© FinTooth</p>
      </section>
      <section className="flex flex-col items-center justify-center px-5 py-10"><div className="mb-8 lg:hidden"><Logo size={44} /></div><AuthCard initialError={searchParams.error} /></section>
    </main>
  );
}
