import "server-only";
import { and, desc, eq, gte, lt, ne } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { DEFAULT_HOURS, ROOM_GRACE_AFTER_MIN, ROOM_OPEN_BEFORE_MIN, bkkToDate, genSlots, weekdayOf } from "@/lib/time";

export type DoctorCardData = { id: string; name: string; avatarUrl: string | null; specialty: string | null; experienceYears: number | null; experienceText: string | null; education: string | null; bio: string | null; rating: number; reviewCount: number };

/** Only APPROVED doctors; the licence number is never returned. */
export async function listApprovedDoctors(): Promise<DoctorCardData[]> {
  const rows = await db.select({ d: t.doctorProfiles, name: t.profiles.fullName, avatar: t.profiles.avatarUrl }).from(t.doctorProfiles)
    .innerJoin(t.profiles, eq(t.profiles.id, t.doctorProfiles.id)).where(eq(t.doctorProfiles.status, "approved"))
    .orderBy(desc(t.doctorProfiles.ratingAvg), desc(t.doctorProfiles.reviewCount));
  return rows.map(({ d, name, avatar }) => ({ id: d.id, name: name ?? "ทันตแพทย์", avatarUrl: avatar, specialty: d.specialty, experienceYears: d.experienceYears,
    experienceText: d.experienceText, education: d.education, bio: d.bio, rating: Number(d.ratingAvg), reviewCount: d.reviewCount }));
}
export async function availabilityFor(doctorId: string, date: string) {
  const rows = await db.select().from(t.doctorAvailability).where(eq(t.doctorAvailability.doctorId, doctorId)); const wd = weekdayOf(date);
  if (rows.length === 0) return DEFAULT_HOURS.weekdays.includes(wd) ? { start: DEFAULT_HOURS.start, end: DEFAULT_HOURS.end } : null;
  const r = rows.find((x) => x.weekday === wd); return r ? { start: r.startTime.slice(0, 5), end: r.endTime.slice(0, 5) } : null;
}
export async function slotsFor(doctorId: string, date: string, slotMinutes: number, minLeadMs: number) {
  const av = await availabilityFor(doctorId, date); if (!av) return [];
  const dayStart = bkkToDate(date, "00:00"), dayEnd = new Date(dayStart.getTime() + 86400000);
  const taken = await db.select({ s: t.appointments.startsAt }).from(t.appointments).where(and(eq(t.appointments.doctorId, doctorId), ne(t.appointments.status, "cancelled"), gte(t.appointments.startsAt, dayStart), lt(t.appointments.startsAt, dayEnd)));
  const takenSet = new Set(taken.map((x) => x.s.getTime())); const earliest = Date.now() + minLeadMs;
  return genSlots(av.start, av.end, slotMinutes).map((time) => { const at = bkkToDate(date, time).getTime(); return { time, available: at >= earliest && !takenSet.has(at) }; });
}
export function roomState(a: { startsAt: Date; endsAt: Date; status: string }, now = new Date()) {
  if (a.status === "cancelled") return "cancelled" as const; if (a.status === "completed") return "ended" as const;
  const open = a.startsAt.getTime() - ROOM_OPEN_BEFORE_MIN * 60_000, close = a.endsAt.getTime() + ROOM_GRACE_AFTER_MIN * 60_000;
  if (now.getTime() < open) return "early" as const; if (now.getTime() > close) return "ended" as const; return "open" as const;
}
export async function getAppointmentFor(id: string, userId: string) {
  const [a] = await db.select().from(t.appointments).where(eq(t.appointments.id, id)).limit(1);
  if (!a || (a.patientId !== userId && a.doctorId !== userId)) return null; return a; // non-participant == "not found"
}
