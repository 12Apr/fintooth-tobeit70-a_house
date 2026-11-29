"use client";
import * as React from "react";
import Link from "next/link";
import { BellRing } from "lucide-react";
import { getNextAppointment } from "@/actions/consult";
type Next = { id: string; startsAt: string; endsAt: string; withName: string } | null;
/** 15-minute reminder: banner + browser notification (if permitted). Google Calendar adds its own popup too. */
export function ReminderWatcher() {
  const [next, setNext] = React.useState<Next>(null); const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    let live = true; const load = () => getNextAppointment().then((r) => live && setNext(r)); load();
    const poll = setInterval(load, 60_000), tick = setInterval(() => setNow(Date.now()), 15_000);
    return () => { live = false; clearInterval(poll); clearInterval(tick); };
  }, []);
  const mins = next ? Math.ceil((new Date(next.startsAt).getTime() - now) / 60_000) : null;
  const active = !!next && mins !== null && mins <= 15 && now < new Date(next.endsAt).getTime();
  React.useEffect(() => {
    if (!active || !next) return;
    try {
      const key = `ft-notified-${next.id}`; if (localStorage.getItem(key)) return; localStorage.setItem(key, "1");
      if ("Notification" in window) {
        if (Notification.permission === "granted") new Notification("ใกล้ถึงเวลานัดปรึกษา", { body: `อีก ${Math.max(mins ?? 0, 0)} นาที กับ ${next.withName}`, icon: "/logo.png" });
        else if (Notification.permission === "default") Notification.requestPermission();
      }
    } catch { /* storage blocked */ }
  }, [active, next, mins]);
  if (!active || !next) return null;
  return (
    <div role="status" className="sticky top-16 z-30 border-b border-primary-200 bg-primary-600 text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 text-sm sm:px-6"><BellRing className="h-4 w-4 shrink-0 animate-pulse" />
        <p className="flex-1">{(mins ?? 0) > 0 ? `อีก ${mins} นาทีถึงเวลานัดกับ ${next.withName}` : `ถึงเวลานัดกับ ${next.withName} แล้ว`}</p>
        <Link href={`/consult/room/${next.id}`} className="rounded-lg bg-white px-3 py-1.5 font-medium text-primary-800">เข้าห้อง</Link></div>
    </div>
  );
}
