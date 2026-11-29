import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { getOwnerPassport } from "@/lib/passport-server";
import { label } from "@/lib/passport";
import { fmtDate } from "@/lib/utils";
import { PrintButton } from "@/components/passport/print-button";
export const metadata: Metadata = { title: "FinTooth Passport", robots: { index: false } };
const v = (x?: string | null) => (x && x.trim() ? x : "—");
const d = (x?: string | null) => (x ? fmtDate(x) : "—");
const money = (n: number | null) => (n == null ? "—" : `฿${n.toLocaleString("th-TH")}`);
function Section({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="mb-5 break-inside-avoid"><h2 className="mb-2 border-b-2 border-primary-600 pb-1 text-base font-bold text-primary-800">{title}</h2>
      <dl className="grid grid-cols-[38%_1fr] gap-x-4 gap-y-1.5 text-[13px]">{rows.map(([k, val]) => <div key={k} className="contents"><dt className="text-ink-soft">{k}</dt><dd className="whitespace-pre-wrap break-words font-medium">{val}</dd></div>)}</dl></section>
  );
}
export default async function Page({ searchParams }: { searchParams: { auto?: string } }) {
  const me = await requireMe(["patient"]); const p = await getOwnerPassport(me.id);
  if (!p) return <p className="p-8">ยังไม่มีข้อมูล Passport</p>;
  return (
    <main className="min-h-dvh bg-neutral-100 p-4 print:bg-white print:p-0">
      <style>{`@page { size: A4; margin: 14mm; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>
      <PrintButton auto={searchParams.auto === "1"} />
      <article className="mx-auto max-w-[210mm] bg-white p-8 shadow-soft print:max-w-none print:p-0 print:shadow-none">
        <header className="mb-6 flex items-center gap-4 rounded-2xl bg-primary-700 p-5 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.avatarUrl ? <img src={p.avatarUrl} alt="" className="h-24 w-24 rounded-2xl border-2 border-white/60 object-cover" /> : <div className="grid h-24 w-24 place-items-center rounded-2xl bg-white/20 text-3xl font-bold">{(p.fullName || "?").slice(0, 1)}</div>}
          <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-widest text-primary-100">FinTooth · Dental Health Passport</p><h1 className="text-2xl font-bold">{v(p.fullName)}</h1>
            <p className="text-sm text-primary-100">{p.nickname ? `ชื่อเล่น ${p.nickname} · ` : ""}{label.gender(p.gender)} · วันเกิด {d(p.birthDate)}</p>
            <p className="mt-1 inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs">แพ้ยา: {v(p.drugAllergies)}</p></div>
        </header>
        <Section title="ข้อมูลส่วนตัว" rows={[["ชื่อ-นามสกุล", v(p.fullName)], ["ชื่อเล่น", v(p.nickname)], ["วันเกิด", d(p.birthDate)], ["เพศ", label.gender(p.gender)], ["เบอร์โทร", v(p.phone)], ["กรุ๊ปเลือด", v(p.bloodType)], ["ผู้ติดต่อฉุกเฉิน", `${v(p.emergencyName)} · ${v(p.emergencyPhone)}`]]} />
        <Section title="ข้อมูลความปลอดภัย" rows={[["แพ้ยา", v(p.drugAllergies)], ["อาการหลังแพ้", v(p.allergyReaction)], ["แพ้สารอื่นๆ", v(p.otherAllergies)], ["โรคประจำตัว", v(p.chronicDiseases)], ["โรคที่เป็นความลับ", v(p.confidentialDiseases)], ["ยาที่ใช้ประจำ", v(p.regularMedications)],
          ["การตั้งครรภ์", label.pregnancy(p.pregnancy)], ["การสูบบุหรี่", label.smoking(p.smoking)], ["ปัญหาจากการทำฟัน", v(p.dentalProblems)], ["เคยฉายรังสี", p.radiation === "yes" ? `เคย ${p.radiationNote}`.trim() : "ไม่เคย"], ["ตรวจฟันครั้งล่าสุด", d(p.lastDentalCheck)]]} />
        <Section title="ประกันสุขภาพ" rows={[["ประเภทสิทธิ", v(p.coverageType)], ["บริษัทประกัน", v(p.insuranceCompany)], ["เลขกรมธรรม์", v(p.policyNumber)], ["วงเงินต่อปี", money(p.annualLimit)], ["ใช้ไปแล้ว", money(p.usedAmount)], ["วันที่รีเซ็ตสิทธิ", d(p.insuranceResetDate)]]} />
        {p.insuranceCardUrl && <section className="mb-5 break-inside-avoid"><h2 className="mb-2 text-sm font-bold text-primary-800">รูปบัตรกรมธรรม์</h2>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.insuranceCardUrl} alt="บัตรกรมธรรม์" className="max-h-56 rounded-lg border border-line" /></section>}
        <footer className="mt-6 border-t border-line pt-3 text-[11px] text-ink-soft">ออกเอกสารเมื่อ {new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })} · เอกสารนี้มีข้อมูลส่วนบุคคลและข้อมูลสุขภาพ กรุณาเก็บรักษาและแชร์เฉพาะผู้ที่จำเป็น</footer>
      </article>
    </main>
  );
}