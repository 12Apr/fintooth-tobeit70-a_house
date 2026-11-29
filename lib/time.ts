// Clinic time is Asia/Bangkok (UTC+7, no DST).
export const TZ = "Asia/Bangkok";
export const bkkToday = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });
export const bkkToDate = (date: string, hhmm: string) => new Date(`${date}T${hhmm.slice(0, 5)}:00+07:00`);
export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const addDays = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export function genSlots(start: string, end: string, minutes: number): string[] {
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5)); const out: string[] = [];
  for (let m = toMin(start); m + minutes <= toMin(end); m += minutes) out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  return out;
}
export const DEFAULT_HOURS = { start: "09:00", end: "17:00", weekdays: [1, 2, 3, 4, 5] };
export const MAX_BOOKING_DAYS = 60;
export const MIN_LEAD_MINUTES = 30;
export const ROOM_OPEN_BEFORE_MIN = 15;
export const ROOM_GRACE_AFTER_MIN = 30;
