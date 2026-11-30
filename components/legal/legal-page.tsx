import { Logo } from "@/components/brand/logo";
import Link from "next/link";
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-cream">
      <header className="border-b border-line bg-white"><div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3"><Logo /><Link href="/login" className="text-sm font-medium text-primary-700">เข้าสู่ระบบ</Link></div></header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 text-[15px] leading-7 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        <h1 className="text-3xl font-bold">{title}</h1><p className="text-sm text-ink-soft">อัปเดตล่าสุด: {updated}</p>{children}
        <p className="pt-6 text-sm text-ink-soft">ติดต่อเรื่องข้อมูลส่วนบุคคล: {CONTACT ? <a className="text-primary-700 underline" href={`mailto:${CONTACT}`}>{CONTACT}</a> : "ผ่านผู้พัฒนาระบบ FinTooth"}</p>
      </main>
    </div>
  );
}