"use client";
import * as React from "react";
import { AlertTriangle, IdCard } from "lucide-react";
import { label } from "@/lib/passport";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/bits";

const v = (x: unknown) => (typeof x === "string" && x.trim() ? x : "—");
/** The meta here was already stripped server-side (no birth date / phone / emergency / insurance). */
export function PassportBubble({ meta, mine, viewer }: { meta: Record<string, unknown>; mine: boolean; viewer: "patient" | "doctor" }) {
  const [avatar, setAvatar] = React.useState<string | null>(null);
  React.useEffect(() => {
    const p = typeof meta.avatarPath === "string" ? meta.avatarPath : null; if (!p || viewer !== "doctor") return;
    supabaseBrowser().storage.from("passport-avatars").createSignedUrl(p, 3600).then(({ data }: { data: { signedUrl: string } | null }) => setAvatar(data?.signedUrl ?? null));
  }, [meta.avatarPath, viewer]);
  const rows: [string, string][] = [
    ["แพ้ยา", v(meta.drugAllergies)], ["อาการหลังแพ้", v(meta.allergyReaction)], ["แพ้สารอื่นๆ", v(meta.otherAllergies)], ["โรคประจำตัว", v(meta.chronicDiseases)],
    ["โรคที่เป็นความลับ", v(meta.confidentialDiseases)], ["ยาที่ใช้ประจำ", v(meta.regularMedications)], ["กรุ๊ปเลือด", v(meta.bloodType)], ["ตั้งครรภ์", label.pregnancy(String(meta.pregnancy ?? ""))],
    ["สูบบุหรี่", label.smoking(String(meta.smoking ?? ""))], ["ปัญหาจากการทำฟัน", v(meta.dentalProblems)], ["เคยฉายรังสี", meta.radiation === "yes" ? `เคย ${v(meta.radiationNote)}` : "ไม่เคย"], ["ตรวจฟันล่าสุด", v(meta.lastDentalCheck)], ["ประเภทสิทธิ", v(meta.coverageType)],
  ];
  return (
    <div className={mine ? "w-72 text-white" : "w-72"}>
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><IdCard className="h-4 w-4" />Passport ผู้ป่วย</p>
      <div className="mb-2 flex items-center gap-2"><Avatar src={avatar} name={String(meta.fullName ?? "")} className="h-10 w-10" /><div><p className="font-semibold">{v(meta.fullName)}</p><p className="text-xs opacity-80">{meta.nickname ? `${v(meta.nickname)} · ` : ""}{label.gender(String(meta.gender ?? ""))}</p></div></div>
      {Boolean(meta.drugAllergies) && !/^ไม่มี/.test(String(meta.drugAllergies)) && <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-rose-500 px-2 py-1 text-xs font-medium text-white"><AlertTriangle className="h-3.5 w-3.5" />แพ้ยา: {String(meta.drugAllergies)}</p>}
      <dl className="space-y-1 text-xs">{rows.map(([k, val]) => <div key={k} className="flex gap-2"><dt className="w-28 shrink-0 opacity-70">{k}</dt><dd className="min-w-0 break-words">{val}</dd></div>)}</dl>
    </div>
  );
}
