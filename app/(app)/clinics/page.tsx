import { requireMe } from "@/lib/auth";
import { ClinicFinder } from "@/components/clinics/clinic-finder";
export const metadata = { title: "คลินิกใกล้ฉัน" };
export default async function Page() { await requireMe(["patient"]); return <ClinicFinder />; }
