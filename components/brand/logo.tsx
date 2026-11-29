import Link from "next/link";
import { cn } from "@/lib/utils";
export function Logo({ className, href = "/", text = true, size = 36 }: { className?: string; href?: string; text?: boolean; size?: number }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2", className)} aria-label="FinTooth หน้าแรก">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="" width={size} height={size} style={{ height: size, width: size }} />
      {text && <span className="text-lg font-bold tracking-tight text-primary-800">FinTooth</span>}
    </Link>
  );
}
