import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  idCardNumber: text('id_card_number').unique(),
  phoneNumber: text('phone_number').unique(),
  passcodeHash: text('passcode_hash'),
  googleId: text('google_id').unique(),
  email: text('email').notNull().default(''),
  fullName: text('full_name').notNull().default('AIRA User'),
  avatarUrl: text('avatar_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const phoneVerifications = pgTable('phone_verifications', {
  id: serial('id').primaryKey(),
  phoneNumber: text('phone_number').notNull().unique(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const doctors = pgTable('doctors', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  specialty: text('specialty').notNull(),
  facility: text('facility').notNull(),
  district: text('district').notNull(),
  languages: text('languages').notNull().default('Kinyarwanda, English'),
  availability: text('availability').notNull(),
  consultationFeeRwf: integer('consultation_fee_rwf').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  doctorId: integer('doctor_id')
    .references(() => doctors.id)
    .notNull(),
  scheduledFor: timestamp('scheduled_for').notNull(),
  reason: text('reason').notNull().default(''),
  status: text('status').notNull().default('confirmed'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const healthSnapshots = pgTable('health_snapshots', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  wellnessScore: integer('wellness_score').notNull().default(84),
  heartRateBpm: integer('heart_rate_bpm').notNull().default(72),
  dailySteps: integer('daily_steps').notNull().default(8400),
  sleepHours: text('sleep_hours').notNull().default('7.5'),
  hydrationMl: integer('hydration_ml').notNull().default(1650),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const symptomChecks = pgTable('symptom_checks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  symptomsText: text('symptoms_text').notNull(),
  severity: text('severity').notNull().default('mild'),
  aiGuidance: text('ai_guidance').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const medicalReports = pgTable('medical_reports', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  title: text('title').notNull(),
  rawNotes: text('raw_notes').notNull(),
  aiSummary: text('ai_summary').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const consultMessages = pgTable('consult_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  snapshot: one(healthSnapshots, {
    fields: [users.id],
    references: [healthSnapshots.userId],
  }),
  symptomChecks: many(symptomChecks),
  medicalReports: many(medicalReports),
  consultMessages: many(consultMessages),
  appointments: many(appointments),
}));

export const doctorRelations = relations(doctors, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentRelations = relations(appointments, ({ one }) => ({
  user: one(users, { fields: [appointments.userId], references: [users.id] }),
  doctor: one(doctors, { fields: [appointments.doctorId], references: [doctors.id] }),
}));
