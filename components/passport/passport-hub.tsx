"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronRight, HeartPulse, Loader2, Lock, Pencil, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/bits";
import { useToast } from "@/components/ui/toast";
import { PassportCard } from "@/components/passport/passport-card";
import { BLOOD_TYPES, COVERAGES, GENDERS, PREGNANCY, SMOKING, personalSchema, safetySchema, insuranceSchema, type PassportView } from "@/lib/passport";
import { attachPassportFile, saveInsurance, savePersonal, saveSafety } from "@/actions/passport";
import { supabaseBrowser } from "@/lib/supabase/client";
import { resizeImage } from "@/lib/image";
import { cn } from "@/lib/utils";
import type { ZodType } from "zod";

type Which = "personal" | "safety" | "insurance" | null;
const Lockd = () => <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"><Lock className="h-2.5 w-2.5" />ไม่ส่งให้หมอ</span>;
function errorsOf(schema: ZodType, v: unknown) {
  const r = schema.safeParse(v); const out: Record<string, string> = {};
  if (!r.success) for (const i of r.error.issues) out[String(i.path[0])] ??= i.message; return out;
}
function FormFooter({ pending, onCancel, err }: { pending: boolean; onCancel: () => void; err: string }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-6 border-t border-line bg-white px-5 pb-1 pt-3">
      {err && <p role="alert" className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-danger">{err}</p>}
      <div className="flex gap-3"><Button variant="outline" onClick={onCancel} className="flex-1">ยกเลิก</Button><Button type="submit" disabled={pending} className="flex-1">{pending && <Loader2 className="h-4 w-4 animate-spin" />}บันทึก</Button></div>
    </div>
  );
}
function PhotoPicker({ userId, kind, label, current, bucket, max, onDone }: { userId: string; kind: "avatar" | "card"; label: string; current: string | null; bucket: string; max: number; onDone: () => void }) {
  const toast = useToast(); const [busy, setBusy] = React.useState(false); const [preview, setPreview] = React.useState(current);
  const onFile = async (file?: File) => {
    if (!file) return; if (!file.type.startsWith("image/")) return toast("กรุณาเลือกไฟล์รูปภาพ", "error");
    setBusy(true);
    try {
      const blob = await resizeImage(file, max); const path = `${userId}/${kind}-${Date.now()}.jpg`;
      const up = await supabaseBrowser().storage.from(bucket).upload(path, blob, { contentType: "image/jpeg", upsert: false }); if (up.error) throw up.error;
      const r = await attachPassportFile(kind, path); if (!r.ok) throw new Error(r.error);
      setPreview(URL.createObjectURL(blob)); toast("อัปโหลดแล้ว"); onDone();
    } catch { toast("อัปโหลดไม่สำเร็จ", "error"); } finally { setBusy(false); }
  };
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}{kind === "card" && <Lockd />}</span>
      <label className={cn("flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/50 p-3 hover:bg-primary-50", busy && "opacity-60")}>
        {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="" className={cn("object-cover", kind === "avatar" ? "h-16 w-16 rounded-xl" : "h-16 w-24 rounded-lg")} />
          : <span className="grid h-16 w-16 place-items-center rounded-xl bg-primary-100 text-primary-500"><Camera className="h-6 w-6" /></span>}
        <span className="flex-1 text-sm text-ink-soft">{busy ? "กำลังอัปโหลด…" : "แตะเพื่อเลือกรูปภาพ"}</span><Upload className="h-5 w-5 text-primary-600" />
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
    </div>
  );
}

export function PassportHub({ view, userId, code }: { view: PassportView; userId: string; code: string }) {
  const router = useRouter(); const toast = useToast();
  const [open, setOpen] = React.useState<Which>(null); const [pending, start] = React.useTransition();
  const [err, setErr] = React.useState(""); const [errs, setErrs] = React.useState<Record<string, string>>({});
  const [p, setP] = React.useState({ fullName: view.fullName, nickname: view.nickname, birthDate: view.birthDate, gender: view.gender, phone: view.phone, bloodType: view.bloodType, emergencyName: view.emergencyName, emergencyPhone: view.emergencyPhone });
  const [s, setS] = React.useState({ drugAllergies: view.drugAllergies, allergyReaction: view.allergyReaction, otherAllergies: view.otherAllergies, chronicDiseases: view.chronicDiseases, confidentialDiseases: view.confidentialDiseases, regularMedications: view.regularMedications, pregnancy: view.pregnancy, smoking: view.smoking, dentalProblems: view.dentalProblems, radiation: view.radiation, radiationNote: view.radiationNote, lastDentalCheck: view.lastDentalCheck });
  const [ins, setIns] = React.useState({ coverageType: view.coverageType, insuranceCompany: view.insuranceCompany, policyNumber: view.policyNumber, annualLimit: view.annualLimit == null ? "" : String(view.annualLimit), usedAmount: view.usedAmount == null ? "" : String(view.usedAmount), insuranceResetDate: view.insuranceResetDate });
  const close = () => { setOpen(null); setErr(""); setErrs({}); };
  const num = (v: string) => (v.trim() === "" ? null : Number(v));
  const submit = (which: Exclude<Which, null>) => (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const payload = which === "personal" ? p : which === "safety" ? s : { ...ins, annualLimit: num(ins.annualLimit), usedAmount: num(ins.usedAmount) };
    const schema = which === "personal" ? personalSchema : which === "safety" ? safetySchema : insuranceSchema;
    const ve = errorsOf(schema, payload); setErrs(ve); if (Object.keys(ve).length) return;
    start(async () => { const r = await (which === "personal" ? savePersonal : which === "safety" ? saveSafety : saveInsurance)(payload); if (!r.ok) return setErr(r.error); toast("บันทึกแล้ว"); close(); router.refresh(); });
  };
  const remaining = view.annualLimit != null ? Math.max(0, view.annualLimit - (view.usedAmount ?? 0)) : null;
  const pct = view.annualLimit ? Math.min(100, Math.round(((view.usedAmount ?? 0) / view.annualLimit) * 100)) : 0;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[minmax(360px,460px)_1fr] lg:items-start">
        <div className="mx-auto w-full max-w-[460px] lg:mx-0">
          <button onClick={() => setOpen("personal")} className="block w-full text-left" aria-label="แก้ไขข้อมูลส่วนตัว"><PassportCard interactive code={code} name={view.fullName} birthDate={view.birthDate} allergies={view.drugAllergies} phone={view.phone} avatarUrl={view.avatarUrl} /></button>
          <Button variant="soft" className="mt-3 w-full" onClick={() => setOpen("personal")}><Pencil className="h-4 w-4" />แก้ไขข้อมูลส่วนตัวและรูปโปรไฟล์</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <button onClick={() => setOpen("safety")} className="group rounded-[var(--radius-card)] border border-line bg-white p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-primary-300">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-100 text-rose-600"><HeartPulse className="h-6 w-6" /></span>
            <span className="flex items-center justify-between"><span className="text-lg font-semibold">ข้อมูลความปลอดภัย</span><ChevronRight className="h-5 w-5 text-ink-soft transition group-hover:translate-x-0.5" /></span>
            <span className="mt-1 block text-sm text-ink-soft">แพ้ยา โรคประจำตัว ยาที่ใช้ประจำ และประวัติทางทันตกรรม</span>
            <span className="mt-3 flex flex-wrap gap-1.5"><Badge tone={view.drugAllergies && !/^ไม่มี/.test(view.drugAllergies) ? "danger" : "muted"}>แพ้ยา: {view.drugAllergies || "ยังไม่ระบุ"}</Badge><Badge tone="muted">โรคประจำตัว: {view.chronicDiseases || "ยังไม่ระบุ"}</Badge></span>
          </button>
          <button onClick={() => setOpen("insurance")} className="group rounded-[var(--radius-card)] border border-line bg-white p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:border-primary-300">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-primary-100 text-primary-700"><ShieldCheck className="h-6 w-6" /></span>
            <span className="flex items-center justify-between"><span className="text-lg font-semibold">ประกันสุขภาพ</span><ChevronRight className="h-5 w-5 text-ink-soft transition group-hover:translate-x-0.5" /></span>
            <span className="mt-1 block text-sm text-ink-soft">{view.coverageType || "ยังไม่ระบุสิทธิ"}{view.insuranceCompany ? ` · ${view.insuranceCompany}` : ""}</span>
            {view.annualLimit != null ? (
              <span className="mt-3 block"><span className="mb-1 flex justify-between text-xs text-ink-soft"><span>ใช้ไปแล้ว ฿{(view.usedAmount ?? 0).toLocaleString("th-TH")}</span><span>คงเหลือ ฿{(remaining ?? 0).toLocaleString("th-TH")}</span></span>
                <span className="block h-2 overflow-hidden rounded-full bg-primary-100"><span className="block h-full rounded-full bg-primary-600" style={{ width: `${pct}%` }} /></span></span>
            ) : <span className="mt-3 block text-xs text-ink-soft">เพิ่มวงเงินและวันรีเซ็ตสิทธิเพื่อรับการแจ้งเตือน</span>}
          </button>
          <p className="flex items-start gap-2 rounded-2xl bg-primary-50 p-4 text-sm text-primary-900 sm:col-span-2 lg:col-span-1 xl:col-span-2"><Lock className="mt-0.5 h-4 w-4 shrink-0" />ตอนเข้าห้องปรึกษา ระบบส่ง Passport ให้หมอ <b>ยกเว้น</b> วันเกิด เบอร์โทร ผู้ติดต่อฉุกเฉิน และข้อมูลประกันทั้งหมด</p>
        </div>
      </div>

      <Dialog open={open === "personal"} onClose={close} title="ข้อมูลส่วนตัว">
        <form onSubmit={submit("personal")} className="space-y-4">
          <PhotoPicker userId={userId} kind="avatar" label="รูปโปรไฟล์" current={view.avatarUrl} bucket="passport-avatars" max={600} onDone={() => router.refresh()} />
          <Field label="ชื่อ - นามสกุล" error={errs.fullName}><Input value={p.fullName} onChange={(e) => setP({ ...p, fullName: e.target.value })} maxLength={120} /></Field>
          <Field label="ชื่อเล่น"><Input value={p.nickname} onChange={(e) => setP({ ...p, nickname: e.target.value })} maxLength={40} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={<>วันเกิด<Lockd /></>} error={errs.birthDate}><Input type="date" max={today} value={p.birthDate} onChange={(e) => setP({ ...p, birthDate: e.target.value })} /></Field>
            <Field label="เพศ"><Select value={p.gender} onChange={(e) => setP({ ...p, gender: e.target.value as typeof p.gender })}>{GENDERS.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}</Select></Field>
            <Field label={<>เบอร์โทร<Lockd /></>} error={errs.phone}><Input type="tel" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
            <Field label="กรุ๊ปเลือด"><Select value={p.bloodType} onChange={(e) => setP({ ...p, bloodType: e.target.value as typeof p.bloodType })}><option value="">ไม่ระบุ</option>{BLOOD_TYPES.map((b) => <option key={b}>{b}</option>)}</Select></Field>
            <Field label={<>ชื่อผู้ติดต่อฉุกเฉิน<Lockd /></>}><Input value={p.emergencyName} onChange={(e) => setP({ ...p, emergencyName: e.target.value })} maxLength={120} /></Field>
            <Field label={<>เบอร์ผู้ติดต่อฉุกเฉิน<Lockd /></>} error={errs.emergencyPhone}><Input type="tel" value={p.emergencyPhone} onChange={(e) => setP({ ...p, emergencyPhone: e.target.value })} /></Field>
          </div>
          <FormFooter pending={pending} onCancel={close} err={err} />
        </form>
      </Dialog>

      <Dialog open={open === "safety"} onClose={close} title="ข้อมูลความปลอดภัย">
        <form onSubmit={submit("safety")} className="space-y-4">
          <Field label="แพ้ยา"><Textarea value={s.drugAllergies} onChange={(e) => setS({ ...s, drugAllergies: e.target.value })} /></Field>
          <Field label="อาการหลังแพ้"><Input value={s.allergyReaction} onChange={(e) => setS({ ...s, allergyReaction: e.target.value })} placeholder="เช่น ผื่น หายใจลำบาก" /></Field>
          <Field label="แพ้สารอื่นๆ"><Input value={s.otherAllergies} onChange={(e) => setS({ ...s, otherAllergies: e.target.value })} placeholder="เช่น ลาเท็กซ์ อาหารทะเล" /></Field>
          <Field label="โรคประจำตัว"><Textarea value={s.chronicDiseases} onChange={(e) => setS({ ...s, chronicDiseases: e.target.value })} /></Field>
          <Field label="โรคที่ต้องเก็บเป็นความลับ" hint="ส่งให้หมอเฉพาะตอนปรึกษา เพื่อความปลอดภัยในการรักษา — ไม่แสดงบนการ์ด"><Textarea value={s.confidentialDiseases} onChange={(e) => setS({ ...s, confidentialDiseases: e.target.value })} /></Field>
          <Field label="ยาที่ใช้ประจำ"><Textarea value={s.regularMedications} onChange={(e) => setS({ ...s, regularMedications: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="การตั้งครรภ์ (Pregnancy)"><Select value={s.pregnancy} onChange={(e) => setS({ ...s, pregnancy: e.target.value as typeof s.pregnancy })}>{PREGNANCY.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</Select></Field>
            <Field label="การสูบบุหรี่ (Smoking)"><Select value={s.smoking} onChange={(e) => setS({ ...s, smoking: e.target.value as typeof s.smoking })}>{SMOKING.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</Select></Field>
            <Field label="เคยฉายรังสีหรือไม่"><Select value={s.radiation} onChange={(e) => setS({ ...s, radiation: e.target.value as typeof s.radiation })}><option value="no">ไม่เคย</option><option value="yes">เคย</option></Select></Field>
            <Field label="ตรวจฟันครั้งล่าสุด" error={errs.lastDentalCheck}><Input type="date" max={today} value={s.lastDentalCheck} onChange={(e) => setS({ ...s, lastDentalCheck: e.target.value })} /></Field>
          </div>
          {s.radiation === "yes" && <Field label="รายละเอียดการฉายรังสี"><Input value={s.radiationNote} onChange={(e) => setS({ ...s, radiationNote: e.target.value })} maxLength={300} /></Field>}
          <Field label="ปัญหาจากการทำฟัน" hint="เช่น ชาไม่ลง เลือดออกไม่หยุด เป็นลมตอนทำฟัน"><Textarea value={s.dentalProblems} onChange={(e) => setS({ ...s, dentalProblems: e.target.value })} /></Field>
          <FormFooter pending={pending} onCancel={close} err={err} />
        </form>
      </Dialog>

      <Dialog open={open === "insurance"} onClose={close} title="ประกันสุขภาพ">
        <form onSubmit={submit("insurance")} className="space-y-4">
          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600"><Lock className="mr-1 inline h-3.5 w-3.5" />ข้อมูลประกันไม่ถูกส่งให้หมอ (ยกเว้นประเภทสิทธิ)</p>
          <Field label="ประเภทสิทธิ"><Select value={ins.coverageType} onChange={(e) => setIns({ ...ins, coverageType: e.target.value })}><option value="">เลือก</option>{COVERAGES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="บริษัทประกัน"><Input value={ins.insuranceCompany} onChange={(e) => setIns({ ...ins, insuranceCompany: e.target.value })} maxLength={120} /></Field>
            <Field label="เลขกรมธรรม์"><Input value={ins.policyNumber} onChange={(e) => setIns({ ...ins, policyNumber: e.target.value })} maxLength={60} autoComplete="off" /></Field>
            <Field label="วงเงินต่อปี (บาท)" error={errs.annualLimit}><Input type="number" inputMode="decimal" min={0} value={ins.annualLimit} onChange={(e) => setIns({ ...ins, annualLimit: e.target.value })} /></Field>
            <Field label="ใช้ไปแล้ว (บาท)" error={errs.usedAmount}><Input type="number" inputMode="decimal" min={0} value={ins.usedAmount} onChange={(e) => setIns({ ...ins, usedAmount: e.target.value })} /></Field>
            <Field label="วันที่รีเซ็ตสิทธิ" error={errs.insuranceResetDate} className="sm:col-span-2"><Input type="date" value={ins.insuranceResetDate} onChange={(e) => setIns({ ...ins, insuranceResetDate: e.target.value })} /></Field>
          </div>
          <PhotoPicker userId={userId} kind="card" label="รูปบัตรกรมธรรม์" current={view.insuranceCardUrl} bucket="insurance-cards" max={1600} onDone={() => router.refresh()} />
          <FormFooter pending={pending} onCancel={close} err={err} />
        </form>
      </Dialog>
    </>
  );
}
