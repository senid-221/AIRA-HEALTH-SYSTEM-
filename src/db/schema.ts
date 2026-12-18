import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  idCardNumber: text('id_card_number').unique(),
  phoneNumber: text('phone_number').unique(),
  passcodeHash: text('passcode_hash'),
  email: text('email').notNull().default(''),
  fullName: text('full_name').notNull().default('Jenny Wilson'),
  selectedAssistant: text('selected_assistant').notNull().default('aira'),
  planTier: text('plan_tier').notNull().default('free'),
  avatarUrl: text('avatar_url').notNull().default(''),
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
  focusTitle: text('focus_title').notNull().default('Take a 20-min mindful walk'),
  focusProgress: integer('focus_progress').notNull().default(65),
  streakDays: integer('streak_days').notNull().default(12),
  eveningMedTaken: boolean('evening_med_taken').notNull().default(false),
  eveningMedName: text('evening_med_name')
    .notNull()
    .default('Vitamin D3 · 1000 IU · 8:00 PM'),
  weeklySteps: text('weekly_steps')
    .notNull()
    .default('[5400,6800,7200,8100,9200,7900,8400]'),
  hydrationMl: integer('hydration_ml').notNull().default(1650),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const symptomChecks = pgTable('symptom_checks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  assistantId: text('assistant_id').notNull().default('aira'),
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
  assistantId: text('assistant_id').notNull().default('aira'),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const healthActivities = pgTable('health_activities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull(),
  metricLabel: text('metric_label').notNull().default(''),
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
  activities: many(healthActivities),
}));
