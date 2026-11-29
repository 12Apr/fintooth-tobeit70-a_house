import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { db, t } from "@/lib/db";
import type { AppRole, DoctorStatus } from "@/lib/db/schema";

export type Me = { id: string; email: string | null; fullName: string | null; avatarUrl: string | null; role: AppRole; onboarded: boolean; doctorStatus: DoctorStatus | null };
export const homeFor = (r: AppRole) => (r === "admin" ? "/admin" : r === "doctor" ? "/doctor" : "/");

export const getAuthUser = cache(async () => { const { data: { user } } = await createClient().auth.getUser(); return user; });

export const getMe = cache(async (): Promise<Me | null> => {
  const user = await getAuthUser(); if (!user) return null;
  let [p] = await db.select().from(t.profiles).where(eq(t.profiles.id, user.id)).limit(1);
  if (!p) {
    await db.insert(t.profiles).values({ id: user.id, email: user.email ?? null,
      fullName: (user.user_metadata?.full_name ?? user.user_metadata?.name ?? null) as string | null,
      avatarUrl: (user.user_metadata?.avatar_url ?? null) as string | null, appRole: "patient" }).onConflictDoNothing();
    [p] = await db.select().from(t.profiles).where(eq(t.profiles.id, user.id)).limit(1);
  }
  let doctorStatus: DoctorStatus | null = null;
  if (p.appRole === "doctor") {
    const [d] = await db.select({ s: t.doctorProfiles.status }).from(t.doctorProfiles).where(eq(t.doctorProfiles.id, user.id)).limit(1);
    doctorStatus = d?.s ?? "incomplete";
  }
  return { id: p.id, email: p.email, fullName: p.fullName, avatarUrl: p.avatarUrl, role: p.appRole, onboarded: !!p.onboardedAt, doctorStatus };
});

export async function requireMe(roles?: AppRole[]): Promise<Me> {
  const me = await getMe(); if (!me) redirect("/login");
  if (roles && !roles.includes(me.role)) redirect(homeFor(me.role));
  return me;
}
export async function actionMe(roles?: AppRole[]): Promise<Me> {
  const me = await getMe(); if (!me || (roles && !roles.includes(me.role))) throw new Error("UNAUTHORIZED");
  return me;
}
export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
export function msg(e: unknown, fallback = "เกิดข้อผิดพลาด กรุณาลองใหม่"): string {
  if (e instanceof Error && e.message === "UNAUTHORIZED") return "ไม่มีสิทธิ์ดำเนินการ";
  console.error(e); return fallback;
}
