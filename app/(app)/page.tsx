import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { loadPassportRow, signedUrl } from "@/lib/passport-server";
import { getNotices } from "@/lib/notifications";
import { PassportCard, passportCode } from "@/components/passport/passport-card";
import { NoticeList } from "@/components/home/notice-list";
export const metadata: Metadata = { title: "หน้าหลัก" };
export default async function HomePage() {
  const me = await requireMe(["patient"]);
  const p = await loadPassportRow(me.id);
  const [avatar, notices] = await Promise.all([signedUrl("passport-avatars", p?.row.avatarPath), getNotices(me.id, p?.data ?? null)]);
  const name = p?.data.fullName || me.fullName || "";
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(360px,460px)_1fr] lg:items-start">
      <section aria-label="Passport ของฉัน" className="mx-auto w-full max-w-[460px] lg:sticky lg:top-24 lg:mx-0">
        <p className="mb-1 text-sm text-ink-soft">สวัสดี</p>
        <h1 className="mb-4 text-2xl font-bold tracking-tight">{name.split(" ")[0] || "คุณ"} 👋</h1>
        <Link href="/passport" className="block" aria-label="เปิด Passport">
          <PassportCard interactive code={passportCode(me.id)} name={name} birthDate={p?.data.birthDate ?? ""} allergies={p?.data.drugAllergies ?? ""} phone={p?.data.phone ?? ""} avatarUrl={avatar} />
        </Link>
        <Link href="/passport" className="mt-3 flex items-center justify-center gap-1 text-sm font-medium text-primary-700 hover:underline">ดูและแก้ไขข้อมูลทั้งหมดใน Passport <ChevronRight className="h-4 w-4" /></Link>
      </section>
      <NoticeList items={notices} className="min-w-0" />
    </div>
  );
}
