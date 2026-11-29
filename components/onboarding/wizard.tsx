"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { COVERAGES, GENDERS, onboardStep1, onboardStep2, onboardStep3 } from "@/lib/passport";
import { submitOnboarding } from "@/actions/passport";
import type { ZodType } from "zod";
const TITLES = ["ข้อมูลส่วนตัว", "ข้อมูลความปลอดภัย", "สิทธิการรักษา"];
function errorsOf(schema: ZodType, v: unknown): Record<string, string> {
  const r = schema.safeParse(v); if (r.success) return {};
  const out: Record<string, string> = {}; for (const i of r.error.issues) out[String(i.path[0])] ??= i.message; return out;
}
const NoneChip = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} className="mt-1.5 rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-800 hover:bg-primary-200">ไม่มี</button>;

export function OnboardingWizard({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const [step, setStep] = React.useState(0); const [pending, start] = React.useTransition();
  const [serverErr, setServerErr] = React.useState(""); const [errs, setErrs] = React.useState<Record<string, string>>({});
  const [s1, setS1] = React.useState({ fullName: defaultName, birthDate: "", gender: "" as string, phone: "" });
  const [s2, setS2] = React.useState({ drugAllergies: "", chronicDiseases: "", regularMedications: "" });
  const [s3, setS3] = React.useState({ coverageType: "", emergencyPhone: "" });
  const today = new Date().toISOString().slice(0, 10);
  const schemas = [onboardStep1, onboardStep2, onboardStep3]; const values = [s1, s2, s3];
  const next = () => {
    const e = errorsOf(schemas[step], values[step]); setErrs(e); if (Object.keys(e).length) return;
    if (step < 2) { setStep(step + 1); window.scrollTo({ top: 0 }); return; }
    start(async () => { const r = await submitOnboarding(s1, s2, s3); if (!r.ok) return setServerErr(r.error); router.refresh(); router.replace("/"); });
  };
  return (
    <div className="mx-auto w-full max-w-xl">
      <ol className="mb-8 flex items-center gap-2" aria-label="ขั้นตอน">
        {TITLES.map((t, i) => (
          <li key={t} className="flex flex-1 items-center gap-2">
            <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold", i < step ? "bg-primary-600 text-white" : i === step ? "bg-primary-600 text-white ring-4 ring-primary-200" : "bg-primary-100 text-primary-700")}>{i < step ? <Check className="h-4 w-4" /> : i + 1}</span>
            <span className={cn("hidden text-sm font-medium sm:block", i === step ? "text-ink" : "text-ink-soft")}>{t}</span>
            {i < 2 && <span className={cn("h-0.5 flex-1 rounded", i < step ? "bg-primary-600" : "bg-primary-100")} />}
          </li>
        ))}
      </ol>
      <div className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7">
        <p className="text-xs font-medium text-primary-600">หน้า {step + 1} จาก 3</p>
        <h1 className="mb-1 text-2xl font-bold">{TITLES[step]}</h1>
        <p className="mb-6 text-sm text-ink-soft">{step === 0 && "ข้อมูลนี้จะอยู่ใน Passport ของคุณ"}{step === 1 && "สำคัญมากต่อความปลอดภัยในการรักษา หากไม่มีให้กด “ไม่มี”"}{step === 2 && "ใช้แสดงสิทธิและติดต่อญาติเมื่อฉุกเฉิน"}</p>
        <div className="space-y-5">
          {step === 0 && (<>
            <Field label="ชื่อ - นามสกุล" error={errs.fullName}><Input value={s1.fullName} onChange={(e) => setS1({ ...s1, fullName: e.target.value })} autoComplete="name" maxLength={120} /></Field>
            <Field label="วันเกิด" error={errs.birthDate}><Input type="date" max={today} value={s1.birthDate} onChange={(e) => setS1({ ...s1, birthDate: e.target.value })} autoComplete="bday" /></Field>
            <div><span className="mb-1.5 block text-sm font-medium">เพศ</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="เพศ">
                {GENDERS.map((g) => <button key={g.v} type="button" role="radio" aria-checked={s1.gender === g.v} onClick={() => setS1({ ...s1, gender: g.v })} className={cn("h-12 rounded-xl border-2 text-[15px] font-medium transition", s1.gender === g.v ? "border-primary-600 bg-primary-50 text-primary-800" : "border-line hover:border-primary-300")}>{g.l}</button>)}
              </div>{errs.gender && <p role="alert" className="mt-1 text-xs font-medium text-danger">กรุณาเลือกเพศ</p>}</div>
            <Field label="เบอร์โทรศัพท์" error={errs.phone}><Input type="tel" inputMode="tel" value={s1.phone} onChange={(e) => setS1({ ...s1, phone: e.target.value })} autoComplete="tel" placeholder="08x-xxx-xxxx" /></Field>
          </>)}
          {step === 1 && (<>
            <div><Field label="แพ้ยา" error={errs.drugAllergies}><Textarea value={s2.drugAllergies} onChange={(e) => setS2({ ...s2, drugAllergies: e.target.value })} placeholder="เช่น เพนิซิลลิน, แอสไพริน" /></Field><NoneChip onClick={() => setS2({ ...s2, drugAllergies: "ไม่มี" })} /></div>
            <div><Field label="โรคประจำตัว" error={errs.chronicDiseases}><Textarea value={s2.chronicDiseases} onChange={(e) => setS2({ ...s2, chronicDiseases: e.target.value })} placeholder="เช่น ความดันโลหิตสูง, เบาหวาน" /></Field><NoneChip onClick={() => setS2({ ...s2, chronicDiseases: "ไม่มี" })} /></div>
            <div><Field label="ยาที่ใช้ประจำ" error={errs.regularMedications}><Textarea value={s2.regularMedications} onChange={(e) => setS2({ ...s2, regularMedications: e.target.value })} placeholder="ชื่อยาและขนาด" /></Field><NoneChip onClick={() => setS2({ ...s2, regularMedications: "ไม่มี" })} /></div>
          </>)}
          {step === 2 && (<>
            <div><span className="mb-1.5 block text-sm font-medium">ประเภทสิทธิ</span>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="ประเภทสิทธิ">
                {COVERAGES.map((c) => <button key={c} type="button" role="radio" aria-checked={s3.coverageType === c} onClick={() => setS3({ ...s3, coverageType: c })} className={cn("min-h-12 rounded-xl border-2 px-3 text-left text-[15px] font-medium transition", s3.coverageType === c ? "border-primary-600 bg-primary-50 text-primary-800" : "border-line hover:border-primary-300")}>{c}</button>)}
              </div>{errs.coverageType && <p role="alert" className="mt-1 text-xs font-medium text-danger">กรุณาเลือกประเภทสิทธิ</p>}</div>
            <Field label="เบอร์โทรผู้ติดต่อฉุกเฉิน" error={errs.emergencyPhone}><Input type="tel" inputMode="tel" value={s3.emergencyPhone} onChange={(e) => setS3({ ...s3, emergencyPhone: e.target.value })} placeholder="08x-xxx-xxxx" /></Field>
          </>)}
        </div>
        {serverErr && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-danger">{serverErr}</p>}
        <div className="mt-7 flex gap-3">
          {step > 0 && <Button variant="outline" size="lg" onClick={() => { setStep(step - 1); setErrs({}); }}><ArrowLeft className="h-4 w-4" />ย้อนกลับ</Button>}
          <Button size="lg" className="flex-1" onClick={next} disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{step < 2 ? <>ถัดไป <ArrowRight className="h-4 w-4" /></> : "เสร็จสิ้นและสร้าง Passport"}</Button>
        </div>
      </div>
    </div>
  );
}
