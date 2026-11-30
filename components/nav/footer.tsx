import Link from "next/link";
import { Lock } from "lucide-react";
import { Logo } from "@/components/brand/logo";
export function Footer({ patient }: { patient: boolean }) {
  return (
    <footer className="mt-16 border-t border-line bg-white pb-24 md:pb-0">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div><Logo /><p className="mt-3 max-w-xs text-sm text-ink-soft">ดูแลฟันให้ครบ จบในที่เดียว — Passport สุขภาพ ปรึกษาทันตแพทย์ และคลินิกใกล้คุณ</p></div>
        {patient && (
          <div><p className="mb-3 text-sm font-semibold">บริการ</p>
            <ul className="space-y-2 text-sm text-ink-soft">
              <li><Link className="hover:text-primary-700" href="/diagram">ฟัน Diagram</Link></li><li><Link className="hover:text-primary-700" href="/consult">ปรึกษาทันตแพทย์ออนไลน์</Link></li>
              <li><Link className="hover:text-primary-700" href="/clinics">คลินิกใกล้ฉัน</Link></li><li><Link className="hover:text-primary-700" href="/passport">Passport</Link></li>
            </ul></div>
        )}
        <div className={patient ? "" : "md:col-span-2"}>
          <p className="mb-3 text-sm font-semibold">ความปลอดภัยและข้อควรทราบ</p>
          <p className="flex items-start gap-2 text-sm text-ink-soft"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />ข้อมูลสุขภาพถูกเข้ารหัสก่อนจัดเก็บ และแชร์ให้แพทย์เฉพาะเท่าที่จำเป็นระหว่างการปรึกษา</p>
          <p className="mt-2 text-sm text-ink-soft">การปรึกษาออนไลน์ไม่ใช่บริการฉุกเฉิน หากมีอาการรุนแรงให้โทร 1669</p>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-ink-soft">© {new Date().getFullYear()} FinTooth · <Link className="hover:text-primary-700" href="/privacy">ความเป็นส่วนตัว</Link> · <Link className="hover:text-primary-700" href="/terms">ข้อกำหนด</Link> · แผนที่© ผู้ร่วมสร้าง OpenStreetMap</div>
    </footer>
  );
}