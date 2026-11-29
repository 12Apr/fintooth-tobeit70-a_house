import type { Metadata } from "next";
import { requireMe } from "@/lib/auth";
import { getOwnerPassport } from "@/lib/passport-server";
import { PassportHub } from "@/components/passport/passport-hub";
import { passportCode } from "@/components/passport/passport-card";
import { PageTitle } from "@/components/ui/bits";
export const metadata: Metadata = { title: "Passport" };
export default async function PassportPage() {
  const me = await requireMe(["patient"]); const view = await getOwnerPassport(me.id); if (!view) return null;
  return (<><PageTitle action={<a href="/passport/print?auto=1" target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary-300 bg-white px-4 text-sm font-medium text-primary-800 hover:bg-primary-50">ส่งออก PDF</a>} title="Passport" sub="ข้อมูลสุขภาพของคุณ เก็บแบบเข้ารหัส และส่งให้หมอเฉพาะเท่าที่จำเป็น" /><PassportHub view={view} userId={me.id} code={passportCode(me.id)} /></>);
}