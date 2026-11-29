import Link from "next/link";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/bits";
import { NavLinks } from "@/components/nav/nav-links";
import type { Me } from "@/lib/auth";
// No "back office" button here (removed per spec): admin/doctor areas have their own role-based nav.
export function Navbar({ me }: { me: Me }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/85 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo href={me.role === "patient" ? "/" : me.role === "doctor" ? "/doctor" : "/admin"} />
        <NavLinks role={me.role} className="hidden md:flex" />
        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 pr-3 hover:bg-primary-50 [&::-webkit-details-marker]:hidden">
            <Avatar src={me.avatarUrl} name={me.fullName ?? me.email} className="h-9 w-9 text-sm" />
            <span className="hidden max-w-[10rem] truncate text-sm font-medium sm:block">{me.fullName ?? me.email}</span>
          </summary>
          <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-white p-2 shadow-lift">
            <div className="border-b border-line px-3 py-2"><p className="truncate text-sm font-semibold">{me.fullName ?? "ผู้ใช้"}</p><p className="truncate text-xs text-ink-soft">{me.email}</p></div>
            {me.role === "patient" && <Link href="/consult/appointments" className="mt-1 block rounded-xl px-3 py-2.5 text-sm hover:bg-primary-50">การนัดหมายของฉัน</Link>}
            <form action="/auth/signout" method="post"><button className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-danger hover:bg-rose-50"><LogOut className="h-4 w-4" /> ออกจากระบบ</button></form>
          </div>
        </details>
      </div>
    </header>
  );
}
