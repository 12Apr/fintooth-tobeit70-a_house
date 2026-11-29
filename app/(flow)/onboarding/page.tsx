import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { Logo } from "@/components/brand/logo";
import { OnboardingWizard } from "@/components/onboarding/wizard";
export const metadata: Metadata = { title: "ยินดีต้อนรับ" };
export default async function OnboardingPage() {
  const me = await requireMe(["patient"]); if (me.onboarded) redirect("/");
  return (<div className="min-h-dvh px-4 py-6"><div className="mx-auto mb-8 flex max-w-xl items-center justify-between"><Logo /></div><OnboardingWizard defaultName={me.fullName ?? ""} /></div>);
}
