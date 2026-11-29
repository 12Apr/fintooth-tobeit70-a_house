import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...i: ClassValue[]) => twMerge(clsx(i));
const TZ = "Asia/Bangkok";
export const fmtDate = (d: string | Date, opts?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", ...opts }).format(new Date(d));
export const fmtTime = (d: string | Date) => new Intl.DateTimeFormat("th-TH", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));
export const fmtDateTime = (d: string | Date) => `${fmtDate(d)} · ${fmtTime(d)} น.`;
export const initials = (name?: string | null) => (name ?? "?").trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join("").toUpperCase();
export const daysUntil = (iso: string | Date) => {
  const a = new Date(new Date().toLocaleDateString("en-CA", { timeZone: TZ })); const b = new Date(new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ }));
  return Math.round((b.getTime() - a.getTime()) / 86400000);
};
