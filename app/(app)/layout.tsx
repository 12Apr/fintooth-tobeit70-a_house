import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth";
import { Navbar } from "@/components/nav/navbar";
import { Footer } from "@/components/nav/footer";
import { BottomNav } from "@/components/nav/nav-links";
import { ReminderWatcher } from "@/components/nav/reminder-watcher";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  if (me.role === "patient" && !me.onboarded) redirect("/onboarding");
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar me={me} />{me.role !== "admin" && <ReminderWatcher />}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-28 sm:px-6 md:pb-10">{children}</main>
      <Footer patient={me.role === "patient"} /><BottomNav role={me.role} />
    </div>
  );
}
