import {
  pgEnum,
  pgTable,
  serial,
  text,
  varchar,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Postgres enums — dávajú DB-level validáciu (nie len TS)
 * a peknú introspekciu v nástrojoch ako Drizzle Studio / pgAdmin.
 */
export const attendanceStatusEnum = pgEnum("attendance_status", [
  "pending",
  "yes",
  "no",
  "unsure",
]);

export const accommodationStatusEnum = pgEnum("accommodation_status", [
  "yes",
  "no",
  "unsure",
]);

/**
 * Hostia (jeden riadok = jeden človek na pozvánke).
 */
export const guests = pgTable("guests", {
  id: serial("id").primaryKey(),
  invitationId: varchar("invitation_id", { length: 32 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  attendance: attendanceStatusEnum("attendance").notNull().default("pending"),
  accommodation: accommodationStatusEnum("accommodation"),
  intolerances: jsonb("intolerances").$type<string[]>().notNull().default([]),
  dietNote: text("diet_note").notNull().default(""),
  song: text("song").notNull().default(""),
  message: text("message").notNull().default(""),
  submitted: boolean("submitted").notNull().default(false),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
});

/**
 * Pozvánky (jeden riadok = jedna rodina / jeden inviteCode).
 */
export const invitations = pgTable("invitations", {
  id: serial("id").primaryKey(),
  inviteCode: varchar("invite_code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
});

/**
 * TypeScript typy odvodené z enum-ov — importuj ich v UI/API,
 * aby si na jednom mieste kontroloval hodnoty.
 *
 * Napr.:  import type { AttendanceStatus } from "@/db/schema";
 */
export type AttendanceStatus = (typeof attendanceStatusEnum.enumValues)[number];
export type AccommodationStatus =
  (typeof accommodationStatusEnum.enumValues)[number];

// Row / insert typy pre tabuľky
export type Guest = typeof guests.$inferSelect;
export type NewGuest = typeof guests.$inferInsert;
export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;
