import Link from "next/link";
import { BellRing, CalendarClock, ShieldCheck, SmilePlus, ListChecks } from "lucide-react";
import type { Notice } from "@/lib/notifications";
import { Badge } from "@/components/ui/bits";
import { buttonVariants } from "@/components/ui/button";
import { cn, fmtDateTime } from "@/lib/utils";
const ICON = { appointment: CalendarClock, checkup: SmilePlus, insurance: ShieldCheck, todo: ListChecks } as const;
function when(n: Notice) {
  if (n.daysLeft >= 900) return null;
  if (n.daysLeft < 0) return { text: `เลยมา ${-n.daysLeft} วัน`, tone: "danger" as const };
  if (n.daysLeft === 0) return { text: "วันนี้", tone: "danger" as const };
  if (n.daysLeft <= 3) return { text: `อีก ${n.daysLeft} วัน`, tone: "warn" as const };
  return { text: `อีก ${n.daysLeft} วัน`, tone: "primary" as const };
}
export function NoticeList({ items, className }: { items: Notice[]; className?: string }) {
  return (
    <section aria-labelledby="notice-h" className={className}>
      <h2 id="notice-h" className="mb-3 flex items-center gap-2 text-lg font-semibold"><BellRing className="h-5 w-5 text-primary-600" /> แจ้งเตือน
        {items.length > 0 && <span className="rounded-full bg-primary-600 px-2 text-xs text-white">{items.length}</span>}</h2>
      {items.length === 0 ? <p className="rounded-2xl border border-dashed border-primary-200 bg-primary-50/60 p-6 text-center text-sm text-ink-soft">ตอนนี้ยังไม่มีเรื่องที่ต้องทำ — เยี่ยมมาก!</p> : (
        <ul className="space-y-3">
          {items.map((n, i) => { const Icon = ICON[n.kind]; const w = when(n); return (
            <li key={n.id} className={cn("flex gap-3 rounded-2xl border bg-white p-4 shadow-soft", i === 0 && n.daysLeft <= 3 ? "border-primary-300 ring-1 ring-primary-200" : "border-line")}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-100 text-primary-700"><Icon className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className="font-semibold leading-snug">{n.title}</p>{w && <Badge tone={w.tone}>{w.text}</Badge>}</div>
                {n.startsAt && <p className="mt-0.5 text-sm font-medium text-primary-700">{fmtDateTime(n.startsAt)}</p>}
                <p className="mt-0.5 text-sm text-ink-soft">{n.body}</p>
                {n.href && n.cta && <Link href={n.href} className={cn(buttonVariants({ variant: "soft", size: "sm" }), "mt-2.5")}>{n.cta}</Link>}
              </div>
            </li>); })}
        </ul>
      )}
    </section>
  );
}
