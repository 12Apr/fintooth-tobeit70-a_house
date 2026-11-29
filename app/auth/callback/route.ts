import { NextResponse, type NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { createClient } from "@/lib/supabase/server";
import { db, t } from "@/lib/db";
import { saveRefreshToken, CALENDAR_SCOPE } from "@/lib/gcal";
import { getMe, homeFor } from "@/lib/auth";
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code"); const role = request.cookies.get("ft_role")?.value ?? null;
  const base = origin; // redirect to the host the user is actually on
  if (!code) return NextResponse.redirect(`${base}/login?error=oauth`);
  const { data, error } = await createClient().auth.exchangeCodeForSession(code);
  if (error || !data.session) return NextResponse.redirect(`${base}/login?error=oauth`);
  // "Log in with Google" must not silently create an account: a brand-new Google user is removed again and sent to Register.
  if (role === "login") {
    const created = new Date(data.user.created_at).getTime(); const last = new Date(data.user.last_sign_in_at ?? data.user.created_at).getTime();
    const [prof] = await db.select({ onboarded: t.profiles.onboardedAt, role: t.profiles.appRole }).from(t.profiles).where(eq(t.profiles.id, data.user.id)).limit(1);
    const [hasPassport] = await db.select({ u: t.passports.userId }).from(t.passports).where(eq(t.passports.userId, data.user.id)).limit(1);
    const brandNew = Math.abs(last - created) < 20_000 && Date.now() - created < 5 * 60_000 && !prof?.onboarded && !hasPassport && (!prof || prof.role === "patient");
    if (brandNew) {
      await db.execute(sql`delete from auth.users where id = ${data.user.id}`).catch(() => {});
      await createClient().auth.signOut().catch(() => {});
      const out = NextResponse.redirect(`${base}/login?error=no_account`);
      request.cookies.getAll().filter((c) => c.name.startsWith("sb-")).forEach((c) => out.cookies.delete(c.name)); out.cookies.delete("ft_role"); return out;
    }
  }
  const rt = data.session.provider_refresh_token;
  if (rt) await saveRefreshToken(data.user.id, rt, CALENDAR_SCOPE).catch(() => {});
  let me = await getMe();
  // Doctor via Google: only for a brand-new account; stays hidden until licence entered + admin approves.
  if (me && role === "doctor" && me.role === "patient" && !me.onboarded) {
    const [hasPassport] = await db.select({ u: t.passports.userId }).from(t.passports).where(eq(t.passports.userId, me.id)).limit(1);
    if (!hasPassport) {
      await db.update(t.profiles).set({ appRole: "doctor" }).where(eq(t.profiles.id, me.id));
      await db.insert(t.doctorProfiles).values({ id: me.id, status: "incomplete" }).onConflictDoNothing();
      me = await getMe();
    }
  }
  const res = NextResponse.redirect(`${base}${me ? homeFor(me.role) : "/"}`); res.cookies.delete("ft_role"); return res;
}