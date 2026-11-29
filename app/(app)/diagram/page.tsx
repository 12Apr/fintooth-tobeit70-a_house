import { desc, eq } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { requireMe } from "@/lib/auth";
import { DentalDiagram } from "@/components/diagram/dental-diagram";
export const metadata = { title: "ฟัน Diagram" };
export default async function Page() {
  const me = await requireMe(["patient"]);
  const [[c], recs] = await Promise.all([
    db.select().from(t.teethCustoms).where(eq(t.teethCustoms.userId, me.id)).limit(1),
    db.select().from(t.treatmentRecords).where(eq(t.treatmentRecords.userId, me.id)).orderBy(desc(t.treatmentRecords.performedAt)).limit(200),
  ]);
  return <DentalDiagram initialCustoms={(c?.customs ?? {}) as Record<string, never>} records={recs.map((r) => ({ id: r.id, tooth: r.toothNumber, title: r.title, category: r.category, status: r.status, date: r.performedAt, clinic: r.clinicName, cost: Number(r.totalCost) }))} />;
}
