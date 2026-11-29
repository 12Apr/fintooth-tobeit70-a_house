import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { requireMe } from "@/lib/auth";
import { listApprovedDoctors } from "@/lib/consult-server";
import { DoctorBrowser } from "@/components/consult/doctor-browser";
import { PageTitle } from "@/components/ui/bits";
import { buttonVariants } from "@/components/ui/button";
export const metadata: Metadata = { title: "ปรึกษาออนไลน์" };
export default async function ConsultPage() {
  await requireMe(["patient"]); const doctors = await listApprovedDoctors();
  return (<><PageTitle title="ปรึกษาทันตแพทย์ออนไลน์" sub="เลือกหมอที่ใช่ แล้วจองเวลาที่สะดวก" action={<Link href="/consult/appointments" className={buttonVariants({ variant: "soft", size: "sm" })}><CalendarClock className="h-4 w-4" />นัดของฉัน</Link>} />
    <Suspense><DoctorBrowser doctors={doctors} /></Suspense></>);
}
