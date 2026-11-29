"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import { ArrowLeftRight, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Card, Empty } from "@/components/ui/bits";
import { useToast } from "@/components/ui/toast";
import { addSymptomReport, addTreatment, deleteTreatment, saveCustoms } from "@/actions/diagram";
import { SEXTANTS, withDefaults, zoneOf, zoneRange, type CustomMap, type ToothCustom } from "@/lib/dental";
import { toothInfo } from "@/lib/teeth";
import type { ViewMode } from "@/components/dental/ToothScene";
import { cn, fmtDate } from "@/lib/utils";

const ToothScene = dynamic(() => import("@/components/dental/ToothScene").then((m) => m.ToothScene), { ssr: false, loading: () => <div className="grid h-full place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary-500" /></div> });
type Rec = { id: string; tooth: number; title: string; category: string; status: string; date: string; clinic: string | null; cost: number };
const SYMPTOMS = ["เสียวฟัน", "ปวดตุบๆ", "ปวดเวลาเคี้ยว", "เหงือกบวม", "เลือดออกตามไรฟัน", "ฟันโยก", "มีกลิ่นปาก", "ฟันแตก/บิ่น", "ฟันผุเห็นเป็นรู"];
type Tab = "zone" | "mine" | "history";

export function DentalDiagram({ initialCustoms, records }: { initialCustoms: CustomMap | Record<string, never>; records: Rec[] }) {
  const toast = useToast(); const [pending, start] = React.useTransition();
  const [view, setView] = React.useState<ViewMode>("all"); const [nonce, setNonce] = React.useState(0); const [labels, setLabels] = React.useState(true);
  const [customs, setCustoms] = React.useState<CustomMap>(() => Object.fromEntries(Object.entries(initialCustoms as Record<string, Partial<ToothCustom>>).map(([k, v]) => [Number(k), v])));
  const [tab, setTab] = React.useState<Tab>("zone"); const [zone, setZone] = React.useState<number | null>(null); const [tooth, setTooth] = React.useState<number | null>(null);
  const [syms, setSyms] = React.useState<string[]>([]); const [pain, setPain] = React.useState(3); const [note, setNote] = React.useState("");
  const [dirty, setDirty] = React.useState(false); const [adding, setAdding] = React.useState(false);

  const statusOf = React.useCallback((f: number) => ({ treated: records.some((r) => r.tooth === f && r.status === "Done"), recommended: records.some((r) => r.tooth === f && r.status === "Pending") }), [records]);
  const z = zone ? SEXTANTS.find((s) => s.id === zone) : undefined;
  const pick = (f: number | null) => { setTooth(f); if (f) { const zz = zoneOf(f); if (zz && tab === "zone") setZone(zz); } };
  const patch = (f: number, p: Partial<ToothCustom>) => { setCustoms((c) => ({ ...c, [f]: { ...c[f], ...p } })); setDirty(true); };
  const cur = tooth ? withDefaults(customs[tooth]) : null;

  return (
    <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 lg:grid-cols-[1fr_400px]">
      <section className="space-y-3">
        <div className="relative h-[52vh] min-h-[340px] overflow-hidden rounded-[var(--radius-card)] border border-line bg-gradient-to-b from-primary-50 to-white lg:h-[68vh]">
          <ToothScene view={view} viewNonce={nonce} showLabels={labels} customs={customs} statusOf={statusOf} focus={tooth} zone={zone} highlightZones={tab === "zone" && !!zone} onPick={pick} onHover={() => {}} />
          <div className="absolute left-3 top-3 flex gap-1 rounded-full bg-white/90 p-1 shadow-soft" role="group" aria-label="มุมมอง">
            {([["all", "ทั้งหมด"], ["upper", "ฟันบน"], ["lower", "ฟันล่าง"]] as const).map(([v, l]) => <button key={v} onClick={() => { setView(v); setNonce((n) => n + 1); }} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", view === v ? "bg-primary-600 text-white" : "text-ink-soft")}>{l}</button>)}
          </div>
          <button onClick={() => setLabels(!labels)} className="absolute right-3 top-3 rounded-full bg-white/90 px-3 py-1.5 text-sm font-medium shadow-soft">{labels ? "ซ่อนเลขซี่" : "แสดงเลขซี่"}</button>
        </div>
        {/* BIG, easy "paired zone" toggle */}
        {tab === "zone" && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="โซนที่เลือกและโซนคู่สบ">
            <button disabled={!z} onClick={() => z && setZone(z.id)} className={cn("min-h-14 rounded-2xl border-2 px-4 py-3 text-left transition", z ? "border-primary-600 bg-primary-600 text-white" : "border-line bg-white text-ink-soft")}>
              <span className="block text-xs opacity-80">โซนที่เลือก</span><span className="block font-semibold">{z ? `${z.id}. ${z.th}` : "แตะฟันเพื่อเลือกโซน"}</span></button>
            <button disabled={!z} onClick={() => z && setZone(z.pair)} className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-primary-300 bg-primary-50 px-4 py-3 text-left font-semibold text-primary-800 transition active:scale-[.98] disabled:opacity-50">
              <ArrowLeftRight className="h-6 w-6 shrink-0" /><span><span className="block text-xs font-normal opacity-80">แตะเพื่อดู</span>ดูโซนคู่สบ{z ? ` (${z.pair})` : ""}</span></button>
          </div>
        )}
      </section>

      <aside className="space-y-3">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-primary-50 p-1" role="tablist">
          {([["zone", "แจ้งอาการ"], ["mine", "ฟันของฉัน"], ["history", "ประวัติรักษา"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("rounded-xl py-2.5 text-sm font-medium", tab === k ? "bg-white shadow-soft text-primary-800" : "text-ink-soft")}>{l}</button>)}
        </div>

        {tab === "zone" && (
          <Card className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-2">{SEXTANTS.map((s) => <button key={s.id} onClick={() => { setZone(s.id); setTooth(null); }} className={cn("rounded-xl border p-2.5 text-left text-sm", zone === s.id ? "border-primary-600 bg-primary-50" : "border-line")}><b>{s.id}. {s.th}</b><span className="block text-xs text-ink-soft">ซี่ {zoneRange(s)}</span></button>)}</div>
            {z ? (<>
              <Field label="อาการ"><div className="flex flex-wrap gap-1.5">{SYMPTOMS.map((s) => { const on = syms.includes(s); return <button key={s} aria-pressed={on} onClick={() => setSyms(on ? syms.filter((x) => x !== s) : [...syms, s])} className={cn("rounded-full border px-3 py-1.5 text-sm", on ? "border-primary-600 bg-primary-600 text-white" : "border-line")}>{s}</button>; })}</div></Field>
              <Field label={`ระดับความปวด ${pain}/10`}><input type="range" min={0} max={10} value={pain} onChange={(e) => setPain(+e.target.value)} className="w-full accent-[var(--color-primary-600)]" /></Field>
              <Field label="รายละเอียดเพิ่มเติม"><Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} /></Field>
              <Button className="w-full" disabled={pending} onClick={() => start(async () => { const r = await addSymptomReport({ zone: z.id, tooth, symptoms: syms, pain, note }); if (r.ok) { toast("บันทึกอาการแล้ว — แนบในห้องปรึกษาได้"); setSyms([]); setNote(""); } else toast(r.error, "error"); })}>บันทึกอาการ{tooth ? ` (ซี่ ${tooth})` : ""}</Button>
            </>) : <p className="text-sm text-ink-soft">แตะที่ฟันบนโมเดล หรือเลือกโซนด้านบน</p>}
          </Card>
        )}

        {tab === "mine" && (
          <Card className="space-y-3 p-4">
            {tooth && cur ? (<>
              <p className="font-semibold">ซี่ {tooth} · {toothInfo(tooth)?.nameTh}</p>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cur.missing} onChange={(e) => patch(tooth, { missing: e.target.checked })} className="h-5 w-5 accent-[var(--color-primary-600)]" />ฟันหายไป/ถอนแล้ว</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cur.sink > 0} onChange={(e) => patch(tooth, { sink: e.target.checked ? 0.6 : 0 })} className="h-5 w-5 accent-[var(--color-primary-600)]" />ฟันคุด/ยังไม่ขึ้น</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cur.tilt} onChange={(e) => patch(tooth, { tilt: e.target.checked })} className="h-5 w-5 accent-[var(--color-primary-600)]" />ฟันเอียง</label>
              <Field label="การบูรณะ"><Select value={cur.resto} onChange={(e) => patch(tooth, { resto: e.target.value as ToothCustom["resto"] })}><option value="none">ไม่มี</option><option value="filling">อุดฟัน</option><option value="crown">ครอบฟัน</option></Select></Field>
              <Field label={`เบี้ยวซ้าย-ขวา ${cur.dx}`}><input type="range" min={-4} max={4} step={0.5} value={cur.dx} onChange={(e) => patch(tooth, { dx: +e.target.value })} className="w-full" /></Field>
              <Field label={`หมุน ${cur.rot}°`}><input type="range" min={-60} max={60} step={5} value={cur.rot} onChange={(e) => patch(tooth, { rot: +e.target.value })} className="w-full" /></Field>
            </>) : <p className="text-sm text-ink-soft">แตะซี่ฟันบนโมเดลเพื่อปรับให้ตรงกับฟันจริงของคุณ</p>}
            <Button className="w-full" disabled={!dirty || pending} onClick={() => start(async () => { const r = await saveCustoms(Object.fromEntries(Object.entries(customs).map(([k, v]) => [k, v]))); if (r.ok) { setDirty(false); toast("บันทึกฟันของฉันแล้ว"); } else toast(r.error, "error"); })}>{dirty ? "บันทึกการเปลี่ยนแปลง" : "บันทึกแล้ว"}</Button>
          </Card>
        )}

        {tab === "history" && (
          <Card className="space-y-3 p-4">
            {records.length === 0 && !adding && <Empty title="ยังไม่มีประวัติรักษา" />}
            {records.map((r) => <div key={r.id} className="flex items-start justify-between gap-2 rounded-xl border border-line p-3 text-sm"><div><p className="font-semibold">ซี่ {r.tooth} · {r.title}</p><p className="text-ink-soft">{fmtDate(r.date)} · {r.status === "Done" ? "เสร็จแล้ว" : "รอรักษา"}{r.clinic ? ` · ${r.clinic}` : ""}{r.cost ? ` · ฿${r.cost.toLocaleString()}` : ""}</p></div>
              <button aria-label="ลบ" className="p-1 text-ink-soft hover:text-danger" onClick={() => start(async () => { if (!confirm("ลบรายการนี้?")) return; const x = await deleteTreatment(r.id); if (!x.ok) toast(x.error, "error"); })}><Trash2 className="h-4 w-4" /></button></div>)}
            {adding ? <TreatForm defTooth={tooth} onDone={() => setAdding(false)} /> : <Button variant="outline" className="w-full" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />เพิ่มประวัติ</Button>}
          </Card>
        )}
      </aside>
    </div>
  );
}

function TreatForm({ defTooth, onDone }: { defTooth: number | null; onDone: () => void }) {
  const toast = useToast(); const [p, start] = React.useTransition();
  const [f, setF] = React.useState({ tooth: String(defTooth ?? 11), category: "medical", title: "", date: new Date().toISOString().slice(0, 10), clinic: "", status: "Done", cost: "0" });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  return (
    <div className="space-y-2.5 rounded-xl bg-primary-50 p-3">
      <div className="grid grid-cols-2 gap-2"><Field label="ซี่ (FDI)"><Input inputMode="numeric" value={f.tooth} onChange={(e) => set("tooth", e.target.value)} /></Field>
        <Field label="ประเภท"><Select value={f.category} onChange={(e) => set("category", e.target.value)}><option value="medical">รักษา</option><option value="cosmetic">ความงาม</option></Select></Field></div>
      <Field label="หัวข้อ"><Input value={f.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="เช่น อุดฟัน, ขูดหินปูน" /></Field>
      <div className="grid grid-cols-2 gap-2"><Field label="วันที่"><Input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Field label="สถานะ"><Select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="Done">เสร็จแล้ว</option><option value="Pending">รอรักษา</option></Select></Field></div>
      <div className="grid grid-cols-2 gap-2"><Field label="คลินิก"><Input value={f.clinic} maxLength={120} onChange={(e) => set("clinic", e.target.value)} /></Field><Field label="ค่าใช้จ่าย (฿)"><Input inputMode="decimal" value={f.cost} onChange={(e) => set("cost", e.target.value)} /></Field></div>
      <div className="flex gap-2"><Button variant="ghost" onClick={onDone}>ยกเลิก</Button><Button className="flex-1" disabled={p || !f.title.trim()} onClick={() => start(async () => { const r = await addTreatment({ tooth: Number(f.tooth), category: f.category, title: f.title, performedAt: f.date, clinic: f.clinic, status: f.status, cost: Number(f.cost) || 0 }); if (r.ok) onDone(); else toast(r.error, "error"); })}>บันทึก</Button></div>
    </div>
  );
}
