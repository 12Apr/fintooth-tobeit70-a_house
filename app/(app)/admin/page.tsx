import { desc, eq, inArray } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { ReviewRow } from "@/components/admin/review-row";
export const metadata = { title: "อนุมัติหมอ" };
export default async function Page() {
  await requireMe(["admin"]);
  const rows = await db.select({ d: t.doctorProfiles, name: t.profiles.fullName, email: t.profiles.email }).from(t.doctorProfiles).innerJoin(t.profiles, eq(t.profiles.id, t.doctorProfiles.id))
    .where(inArray(t.doctorProfiles.status, ["pending", "approved", "rejected"])).orderBy(desc(t.doctorProfiles.createdAt)).limit(200);
  const map = (r: (typeof rows)[number]) => ({ id: r.d.id, name: r.name ?? "-", email: r.email ?? "-", license: r.d.licenseNumber ?? "-", specialty: r.d.specialty, years: r.d.experienceYears, education: r.d.education, status: r.d.status });
  const groups = [["รอตรวจสอบ", "pending"], ["อนุมัติแล้ว", "approved"], ["ไม่ผ่าน", "rejected"]] as const;
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6"><h1 className="text-2xl font-semibold">อนุมัติบัญชีหมอ</h1>
      <p className="text-sm text-ink-soft">ตรวจเลขใบประกอบวิชาชีพกับฐานข้อมูลของทันตแพทยสภาก่อนอนุมัติ — เมื่ออนุมัติ หมอจะปรากฏในหน้าปรึกษาออนไลน์</p>
      {groups.map(([title, s]) => { const g = rows.filter((r) => r.d.status === s).map(map); return (
        <section key={s} className="space-y-2"><h2 className="font-semibold">{title} ({g.length})</h2>{g.length === 0 ? <p className="text-sm text-ink-soft">ไม่มีรายการ</p> : g.map((x) => <ReviewRow key={x.id} d={x} />)}</section>); })}
    </div>
  );
}
