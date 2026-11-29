"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, MapPin, ScanFace, Stethoscope, IdCard, ShieldCheck, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/lib/db/schema";
const ITEMS = {
  patient: [
    { href: "/", label: "หน้าหลัก", short: "หน้าหลัก", icon: Home },
    { href: "/diagram", label: "ฟัน Diagram", short: "Diagram", icon: ScanFace },
    { href: "/consult", label: "ปรึกษาออนไลน์", short: "ปรึกษา", icon: Stethoscope },
    { href: "/clinics", label: "คลินิกใกล้ฉัน", short: "คลินิก", icon: MapPin },
    { href: "/passport", label: "Passport", short: "Passport", icon: IdCard },
  ],
  doctor: [{ href: "/doctor", label: "ระบบของหมอ", short: "ระบบหมอ", icon: ClipboardList }],
  admin: [{ href: "/admin", label: "อนุมัติหมอ", short: "อนุมัติ", icon: ShieldCheck }],
} as const;
const active = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
export function NavLinks({ role, className }: { role: AppRole; className?: string }) {
  const path = usePathname();
  return (
    <nav aria-label="เมนูหลัก" className={cn("items-center gap-1", className)}>
      {ITEMS[role].map(({ href, label }) => (
        <Link key={href} href={href} aria-current={active(path, href) ? "page" : undefined}
          className={cn("rounded-full px-4 py-2 text-sm font-medium transition-colors", active(path, href) ? "bg-primary-600 text-white" : "text-ink-soft hover:bg-primary-50 hover:text-ink")}>{label}</Link>
      ))}
    </nav>
  );
}
export function BottomNav({ role }: { role: AppRole }) {
  const path = usePathname();
  if (role !== "patient") return null;
  if (/^\/consult\/room\//.test(path)) return null; // full-screen chat
  return (
    <nav aria-label="เมนูหลัก" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur-lg md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {ITEMS.patient.map(({ href, short, icon: Icon }) => { const on = active(path, href); return (
          <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", on ? "text-primary-700" : "text-ink-soft")}>
            <span className={cn("grid h-8 w-12 place-items-center rounded-full transition-colors", on && "bg-primary-100")}><Icon className="h-[22px] w-[22px]" /></span>{short}</Link></li>); })}
      </ul>
    </nav>
  );
}
