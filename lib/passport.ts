import { z } from "zod";
export const GENDERS = [{ v: "male", l: "ชาย" }, { v: "female", l: "หญิง" }, { v: "other", l: "อื่นๆ" }] as const;
export const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "ไม่ทราบ"] as const;
export const COVERAGES = ["บัตรทอง (UC)", "ประกันสังคม", "ข้าราชการ / รัฐวิสาหกิจ", "ประกันสุขภาพเอกชน", "ชำระเงินเอง"] as const;
export const PREGNANCY = [{ v: "na", l: "ไม่เกี่ยวข้อง" }, { v: "no", l: "ไม่ตั้งครรภ์" }, { v: "yes", l: "ตั้งครรภ์" }] as const;
export const SMOKING = [{ v: "never", l: "ไม่สูบ" }, { v: "former", l: "เคยสูบ" }, { v: "current", l: "สูบอยู่" }] as const;

const text = (max = 500) => z.string().trim().max(max).default("");
const reqText = (max = 500) => z.string().trim().min(1, "กรุณากรอกข้อมูล").max(max);
const phone = z.string().trim().regex(/^[0-9+\-\s]{8,16}$/, "เบอร์โทรไม่ถูกต้อง");
const optPhone = z.union([phone, z.literal("")]).default("");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "วันที่ไม่ถูกต้อง");
const optDate = z.union([isoDate, z.literal("")]).default("");
const money = z.number().min(0).max(100_000_000).nullable().default(null);

export const personalSchema = z.object({
  fullName: reqText(120), nickname: text(40),
  birthDate: isoDate.refine((d) => d >= "1900-01-01" && d <= new Date().toISOString().slice(0, 10), "วันเกิดไม่ถูกต้อง"),
  gender: z.enum(["male", "female", "other"]), phone,
  bloodType: z.union([z.enum(BLOOD_TYPES), z.literal("")]).default(""),
  emergencyName: text(120), emergencyPhone: optPhone,
});
export const safetySchema = z.object({
  drugAllergies: text(), allergyReaction: text(), otherAllergies: text(), chronicDiseases: text(), confidentialDiseases: text(), regularMedications: text(),
  pregnancy: z.enum(["na", "no", "yes"]).default("na"), smoking: z.enum(["never", "former", "current"]).default("never"),
  dentalProblems: text(), radiation: z.enum(["no", "yes"]).default("no"), radiationNote: text(300), lastDentalCheck: optDate,
});
export const insuranceSchema = z.object({
  coverageType: text(80), insuranceCompany: text(120), policyNumber: text(60), annualLimit: money, usedAmount: money, insuranceResetDate: optDate,
});
export const onboardStep1 = z.object({ fullName: reqText(120), birthDate: personalSchema.shape.birthDate, gender: personalSchema.shape.gender, phone });
export const onboardStep2 = z.object({ drugAllergies: reqText(), chronicDiseases: reqText(), regularMedications: reqText() });
export const onboardStep3 = z.object({ coverageType: reqText(80), emergencyPhone: phone });

export type Personal = z.infer<typeof personalSchema>;
export type Safety = z.infer<typeof safetySchema>;
export type Insurance = z.infer<typeof insuranceSchema>;
export type PassportData = Personal & Safety & Insurance;

export const EMPTY_PASSPORT: PassportData = {
  fullName: "", nickname: "", birthDate: "", gender: "other", phone: "", bloodType: "", emergencyName: "", emergencyPhone: "",
  drugAllergies: "", allergyReaction: "", otherAllergies: "", chronicDiseases: "", confidentialDiseases: "", regularMedications: "",
  pregnancy: "na", smoking: "never", dentalProblems: "", radiation: "no", radiationNote: "", lastDentalCheck: "",
  coverageType: "", insuranceCompany: "", policyNumber: "", annualLimit: null, usedAmount: null, insuranceResetDate: "",
};
export type PassportView = PassportData & { avatarUrl: string | null; insuranceCardUrl: string | null };

/** NEVER sent to a doctor: birth date, phone, emergency contact, insurance company/policy/limit/used/reset date, card photo. */
export const HIDDEN_FROM_DOCTOR = ["birthDate", "phone", "emergencyName", "emergencyPhone", "insuranceCompany", "policyNumber", "annualLimit", "usedAmount", "insuranceResetDate"] as const;
export type DoctorPassportView = Omit<PassportData, (typeof HIDDEN_FROM_DOCTOR)[number]> & { avatarUrl: string | null };
export function toDoctorView(full: PassportData, avatarUrl: string | null): DoctorPassportView {
  const copy: Partial<PassportData> = { ...full };
  for (const k of HIDDEN_FROM_DOCTOR) delete copy[k];
  return { ...(copy as Omit<PassportData, (typeof HIDDEN_FROM_DOCTOR)[number]>), avatarUrl };
}
export const label = {
  gender: (v: string) => GENDERS.find((g) => g.v === v)?.l ?? "-",
  pregnancy: (v: string) => PREGNANCY.find((g) => g.v === v)?.l ?? "-",
  smoking: (v: string) => SMOKING.find((g) => g.v === v)?.l ?? "-",
};
