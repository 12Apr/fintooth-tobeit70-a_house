import { AlertTriangle, Phone } from "lucide-react";
import { Avatar } from "@/components/ui/bits";
import { cn, fmtDate } from "@/lib/utils";
/** ID-card style Passport (1.586:1), primary purple. Shows: name, photo, birth date, drug allergy, phone. */
export function PassportCard({ name, birthDate, allergies, phone, avatarUrl, code, className, interactive }: { name: string; birthDate: string; allergies: string; phone: string; avatarUrl?: string | null; code: string; className?: string; interactive?: boolean }) {
  const noAllergy = !allergies || /^(ไม่มี|ไม่แพ้|-)/.test(allergies.trim());
  return (
    <div className={cn("relative aspect-[1.586/1] w-full overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-primary-800 via-primary-600 to-primary-500 p-4 text-white shadow-lift sm:p-5", interactive && "transition-transform hover:-translate-y-0.5", className)}>
      <svg className="pointer-events-none absolute -right-10 -top-6 h-[120%] w-3/5 opacity-[0.12]" viewBox="0 0 100 120" fill="currentColor" aria-hidden>
        <path d="M50 8c-14-10-40-6-44 18-3 20 6 34 10 52 3 14 6 34 16 34 8 0 7-22 18-22s10 22 18 22c10 0 13-20 16-34 4-18 13-32 10-52C90 2 64-2 50 8Z" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-cream via-primary-200 to-transparent" />
      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between">
          <div><p className="text-[10px] font-medium uppercase tracking-[0.2em] text-primary-100 sm:text-xs">Dental Passport</p><p className="text-sm font-bold sm:text-base">FinTooth</p></div>
          <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[10px] tracking-wider sm:text-xs">{code}</span>
        </div>
        <div className="mt-2 flex min-h-0 flex-1 items-center gap-3 sm:gap-4">
          <Avatar src={avatarUrl} name={name} className="h-[4.6rem] w-[4.6rem] shrink-0 rounded-2xl border-2 border-white/70 bg-white/20 text-xl text-white sm:h-24 sm:w-24" />
          <dl className="min-w-0 flex-1 space-y-1 text-xs sm:space-y-1.5 sm:text-sm">
            <div><dt className="sr-only">ชื่อ-นามสกุล</dt><dd className="truncate text-base font-semibold leading-tight sm:text-xl">{name || "—"}</dd></div>
            <div className="flex gap-1.5"><dt className="text-primary-100">เกิด</dt><dd className="font-medium">{birthDate ? fmtDate(birthDate, { timeZone: "UTC" }) : "—"}</dd></div>
            <div className="flex items-center gap-1.5"><dt className="sr-only">เบอร์โทร</dt><Phone className="h-3 w-3 text-primary-100" /><dd className="font-medium tabular-nums">{phone || "—"}</dd></div>
          </dl>
        </div>
        <div className={cn("mt-1 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs sm:text-sm", noAllergy ? "bg-white/15 text-primary-50" : "bg-rose-500/90 text-white")}>
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" /><span className="shrink-0 font-medium">แพ้ยา</span><span className="truncate">{allergies || "ยังไม่ระบุ"}</span>
        </div>
      </div>
    </div>
  );
}
export const passportCode = (id: string) => `FT-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
