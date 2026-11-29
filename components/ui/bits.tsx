import * as React from "react";
import { Star } from "lucide-react";
import { cn, initials } from "@/lib/utils";
export function Avatar({ src, name, className }: { src?: string | null; name?: string | null; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ""} referrerPolicy="no-referrer" className={cn("h-12 w-12 rounded-full object-cover", className)} />
  ) : (
    <span className={cn("grid h-12 w-12 place-items-center rounded-full bg-primary-100 font-semibold text-primary-700", className)} aria-label={name ?? ""}>{initials(name)}</span>
  );
}
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} จาก 5 ดาว`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} width={size} height={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-primary-200"} />)}
    </span>
  );
}
export function Badge({ children, tone = "primary", className }: { children: React.ReactNode; tone?: "primary" | "ok" | "warn" | "danger" | "muted"; className?: string }) {
  const c = { primary: "bg-primary-100 text-primary-800", ok: "bg-emerald-100 text-emerald-800", warn: "bg-amber-100 text-amber-800", danger: "bg-rose-100 text-rose-800", muted: "bg-slate-100 text-slate-600" }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", c, className)}>{children}</span>;
}
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn("rounded-[var(--radius-card)] border border-line bg-white shadow-soft", className)} {...p} />; }
export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-ink-soft">{sub}</p>}</div>{action}
    </div>
  );
}
export function Empty({ icon, title, sub }: { icon?: React.ReactNode; title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[var(--radius-card)] border border-dashed border-primary-200 bg-primary-50/50 px-6 py-10 text-center">
      {icon && <div className="text-primary-400">{icon}</div>}<p className="font-medium text-ink">{title}</p>{sub && <p className="max-w-sm text-sm text-ink-soft">{sub}</p>}
    </div>
  );
}
