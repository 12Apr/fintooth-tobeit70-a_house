"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { CALENDAR_SCOPE } from "@/lib/gcal";
import { rateLimit } from "@/lib/ratelimit";
import { fail, type ActionResult } from "@/lib/auth";
const ip = () => headers().get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
const email = z.string().trim().toLowerCase().email("อีเมลไม่ถูกต้อง").max(254);
const password = z.string().min(8, "รหัสผ่านอย่างน้อย 8 ตัวอักษร").max(72);

export async function signInEmail(input: unknown): Promise<ActionResult> {
  const p = z.object({ email, password: z.string().min(1).max(72) }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  if (!rateLimit(`login:${ip()}:${p.data.email}`, 8, 10 * 60_000)) return fail("พยายามเข้าสู่ระบบมากเกินไป ลองใหม่ใน 10 นาที");
  const { error } = await createClient().auth.signInWithPassword(p.data);
  if (error) return fail("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
  return { ok: true };
}
export async function signUpEmail(input: unknown): Promise<ActionResult<{ needsConfirm: boolean }>> {
  const p = z.object({ role: z.enum(["patient", "doctor"]), fullName: z.string().trim().min(2, "กรุณากรอกชื่อ-นามสกุล").max(120), email, password, licenseNumber: z.string().trim().max(32).optional() })
    .superRefine((v, ctx) => { if (v.role === "doctor" && !v.licenseNumber) ctx.addIssue({ code: "custom", path: ["licenseNumber"], message: "กรุณากรอกเลขใบประกอบวิชาชีพ" }); }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0].message);
  if (!rateLimit(`signup:${ip()}`, 5, 60 * 60_000)) return fail("สมัครบ่อยเกินไป ลองใหม่ภายหลัง");
  const d = p.data;
  const { data, error } = await createClient().auth.signUp({ email: d.email, password: d.password,
    options: { emailRedirectTo: site(),
      data: { full_name: d.fullName, account_type: d.role, license_number: d.role === "doctor" ? d.licenseNumber : undefined } } }); // read by handle_new_user (never 'admin')
  if (error) return fail(error.message.toLowerCase().includes("registered") ? "อีเมลนี้ถูกใช้งานแล้ว" : "สมัครสมาชิกไม่สำเร็จ");
  return { ok: true, needsConfirm: !data.session };
}
export async function googleStart(role: "patient" | "doctor" | "login"): Promise<never> {
  if (!rateLimit(`google:${ip()}`, 20, 10 * 60_000)) redirect("/login?error=rate");
  const r = role === "doctor" ? "doctor" : role === "patient" ? "patient" : "";
  cookies().set("ft_role", r || "login", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
  const { data, error } = await createClient().auth.signInWithOAuth({ provider: "google",
    options: { redirectTo: site(), scopes: `${CALENDAR_SCOPE} openid email profile`,
      queryParams: { access_type: "offline", prompt: "consent" } } }); // offline+consent => refresh token for Calendar
  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}