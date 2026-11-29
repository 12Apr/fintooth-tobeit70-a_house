// Query-builder schema only. Tables, RLS, triggers and storage come from supabase/migrations/0001_fintooth.sql
import { bigint, date, index, integer, jsonb, numeric, pgTable, primaryKey, smallint, text, time, timestamp, uuid } from "drizzle-orm/pg-core";

export type AppRole = "patient" | "doctor" | "admin";
export type DoctorStatus = "incomplete" | "pending" | "approved" | "rejected";
export type AppointmentStatus = "booked" | "completed" | "cancelled";
export type MessageKind = "text" | "image" | "video" | "diagram" | "passport" | "system";
const ts = (n: string) => timestamp(n, { withTimezone: true });

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(), email: text("email"), fullName: text("full_name"), avatarUrl: text("avatar_url"),
  appRole: text("app_role").$type<AppRole>().notNull().default("patient"), onboardedAt: ts("onboarded_at"),
  createdAt: ts("created_at").defaultNow().notNull(),
});
export const doctorProfiles = pgTable("doctor_profiles", {
  id: uuid("id").primaryKey(), licenseNumber: text("license_number"), specialty: text("specialty"),
  experienceYears: integer("experience_years"), experienceText: text("experience_text"), education: text("education"), bio: text("bio"),
  status: text("status").$type<DoctorStatus>().notNull().default("incomplete"), rejectedReason: text("rejected_reason"),
  reviewedBy: uuid("reviewed_by"), reviewedAt: ts("reviewed_at"),
  ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("0"), reviewCount: integer("review_count").notNull().default(0),
  slotMinutes: integer("slot_minutes").notNull().default(30), createdAt: ts("created_at").defaultNow().notNull(),
});
export const doctorAvailability = pgTable("doctor_availability", {
  doctorId: uuid("doctor_id").notNull(), weekday: smallint("weekday").notNull(), startTime: time("start_time").notNull(), endTime: time("end_time").notNull(),
}, (t) => [primaryKey({ columns: [t.doctorId, t.weekday] })]);
export const passports = pgTable("passports", {
  userId: uuid("user_id").primaryKey(), dataEnc: text("data_enc").notNull(), lastDentalCheck: date("last_dental_check"),
  insuranceResetDate: date("insurance_reset_date"), avatarPath: text("avatar_path"), insuranceCardPath: text("insurance_card_path"),
  updatedAt: ts("updated_at").defaultNow().notNull(),
});
export const teethCustoms = pgTable("teeth_customs", {
  userId: uuid("user_id").primaryKey(), customs: jsonb("customs").$type<Record<string, unknown>>().notNull().default({}), updatedAt: ts("updated_at").defaultNow().notNull(),
});
export const symptomReports = pgTable("symptom_reports", {
  id: uuid("id").defaultRandom().primaryKey(), userId: uuid("user_id").notNull(), zone: smallint("zone").notNull(), toothNumber: smallint("tooth_number"),
  symptoms: text("symptoms").array().notNull().default([]), pain: smallint("pain").notNull(), note: text("note"),
  customs: jsonb("customs").$type<Record<string, unknown>>().notNull().default({}), createdAt: ts("created_at").defaultNow().notNull(),
}, (t) => [index("symptom_reports_user_idx").on(t.userId, t.createdAt)]);
export type ComponentItem = { name: string; quantity: string; cost: number };
export const treatmentRecords = pgTable("treatment_records", {
  id: uuid("id").defaultRandom().primaryKey(), userId: uuid("user_id").notNull(), toothNumber: smallint("tooth_number").notNull(),
  category: text("category").$type<"medical" | "cosmetic">().notNull(), title: text("title").notNull(), diagnosis: text("diagnosis"),
  performedAt: date("performed_at").notNull(), clinicName: text("clinic_name"), dentistName: text("dentist_name"),
  status: text("status").$type<"Done" | "Pending">().notNull().default("Done"), beforeNote: text("before_note"), afterNote: text("after_note"),
  components: jsonb("components").$type<ComponentItem[]>().notNull().default([]),
  totalCost: numeric("total_cost", { precision: 10, scale: 2 }).notNull().default("0"), createdAt: ts("created_at").defaultNow().notNull(),
}, (t) => [index("treatment_records_user_idx").on(t.userId, t.toothNumber)]);
export const appointments = pgTable("appointments", {
  id: uuid("id").defaultRandom().primaryKey(), patientId: uuid("patient_id").notNull(), doctorId: uuid("doctor_id").notNull(),
  startsAt: ts("starts_at").notNull(), endsAt: ts("ends_at").notNull(), status: text("status").$type<AppointmentStatus>().notNull().default("booked"),
  reason: text("reason"), endedAt: ts("ended_at"), patientGcalEventId: text("patient_gcal_event_id"), doctorGcalEventId: text("doctor_gcal_event_id"),
  createdAt: ts("created_at").defaultNow().notNull(),
});
export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(), appointmentId: uuid("appointment_id").notNull(), senderId: uuid("sender_id").notNull(),
  kind: text("kind").$type<MessageKind>().notNull(), body: text("body"), mediaPath: text("media_path"),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}), createdAt: ts("created_at").defaultNow().notNull(),
});
export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(), appointmentId: uuid("appointment_id").notNull().unique(), patientId: uuid("patient_id").notNull(),
  doctorId: uuid("doctor_id").notNull(), rating: smallint("rating").notNull(), comment: text("comment"), createdAt: ts("created_at").defaultNow().notNull(),
});
export const googleTokens = pgTable("google_tokens", {
  userId: uuid("user_id").primaryKey(), refreshTokenEnc: text("refresh_token_enc").notNull(), scopes: text("scopes"), updatedAt: ts("updated_at").defaultNow().notNull(),
});
export const passportAccessLog = pgTable("passport_access_log", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(), appointmentId: uuid("appointment_id").notNull(),
  doctorId: uuid("doctor_id").notNull(), patientId: uuid("patient_id").notNull(), accessedAt: ts("accessed_at").defaultNow().notNull(),
});
