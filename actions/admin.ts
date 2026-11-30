"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { actionMe, fail, msg, type ActionResult } from "@/lib/auth";

const input = z.object({ id: z.string().uuid(), decision: z.enum(["approve", "reject", "revoke"]), reason: z.string().trim().max(300).optional() });
export async function reviewDoctor(raw: unknown): Promise<ActionResult> {
  try {
    const me = await actionMe(["admin"]); const p = input.safeParse(raw); if (!p.success) return fail("ข้อมูลไม่ถูกต้อง");
    const { id, decision, reason } = p.data; if (decision !== "approve" && !reason) return fail("กรุณาระบุเหตุผล");
    const [d] = await db.select().from(t.doctorProfiles).where(eq(t.doctorProfiles.id, id)).limit(1); if (!d) return fail("ไม่พบบัญชี");
    if (decision === "approve" && !d.licenseNumber) return fail("ยังไม่มีเลขใบประกอบ");
    if (decision === "approve" && (!d.specialty?.trim() || !d.education?.trim())) return fail("หมอยังไม่ได้กรอกความเชี่ยวชาญหรือวุฒิการศึกษา");
    await db.update(t.doctorProfiles).set({ status: decision === "approve" ? "approved" : "rejected", rejectedReason: decision === "approve" ? null : reason ?? null, reviewedBy: me.id, reviewedAt: new Date() }).where(eq(t.doctorProfiles.id, id));
    revalidatePath("/admin"); revalidatePath("/consult"); return { ok: true };
  } catch (e) { return fail(msg(e)); }
}