import { and, desc, eq, isNull } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from './index.ts';
import {
  appointments,
  consultMessages,
  doctors,
  healthSnapshots,
  medicalReports,
  phoneVerifications,
  symptomChecks,
  users,
} from './schema.ts';
import { computeWellnessScore } from '../utils/healthLogic.ts';

async function ensureDefaultHealthState(userId: number) {
  const existingSnapshot = await db
    .select()
    .from(healthSnapshots)
    .where(eq(healthSnapshots.userId, userId))
    .limit(1);

  if (existingSnapshot.length === 0) {
    await db.insert(healthSnapshots).values({ userId }).onConflictDoNothing();
  }
}

/* ------------------------------------------------------------------ users */

export async function getUserByUid(uid: string) {
  const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  return rows[0] ?? null;
}

export async function getUserByIdCard(idCardNumber: string) {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.idCardNumber, idCardNumber))
    .limit(1);
  return rows[0] ?? null;
}

export async function getUserByPhone(phoneNumber: string) {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.phoneNumber, phoneNumber))
    .limit(1);
  return rows[0] ?? null;
}

export async function getUserByGoogleId(googleId: string) {
  const rows = await db.select().from(users).where(eq(users.googleId, googleId)).limit(1);
  return rows[0] ?? null;
}

export async function createCredentialUser(params: {
  idCardNumber: string;
  phoneNumber: string;
  passcodeHash: string;
  fullName: string;
}) {
  const uid = `cred_${crypto.randomUUID()}`;
  const inserted = await db
    .insert(users)
    .values({
      uid,
      idCardNumber: params.idCardNumber,
      phoneNumber: params.phoneNumber,
      passcodeHash: params.passcodeHash,
      fullName: params.fullName,
    })
    .returning();

  const user = inserted[0];
  await ensureDefaultHealthState(user.id);
  return user;
}

export async function upsertGoogleUser(params: {
  googleId: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}) {
  const inserted = await db
    .insert(users)
    .values({
      uid: `google_${params.googleId}`,
      googleId: params.googleId,
      email: params.email,
      fullName: params.fullName,
      avatarUrl: params.avatarUrl ?? '',
    })
    .onConflictDoUpdate({
      target: users.googleId,
      set: {
        email: params.email,
        fullName: params.fullName,
        ...(params.avatarUrl ? { avatarUrl: params.avatarUrl } : {}),
      },
    })
    .returning();

  const user = inserted[0];
  await ensureDefaultHealthState(user.id);
  return user;
}

export async function updateUserProfile(
  userId: number,
  patch: Partial<{ fullName: string; avatarUrl: string }>,
) {
  const [updated] = await db.update(users).set(patch).where(eq(users.id, userId)).returning();
  return updated;
}

/* ------------------------------------------------- phone OTP verification */

export async function upsertPhoneVerification(params: {
  phoneNumber: string;
  codeHash: string;
  expiresAt: Date;
}) {
  const [row] = await db
    .insert(phoneVerifications)
    .values({
      phoneNumber: params.phoneNumber,
      codeHash: params.codeHash,
      expiresAt: params.expiresAt,
      attempts: 0,
      consumedAt: null,
    })
    .onConflictDoUpdate({
      target: phoneVerifications.phoneNumber,
      set: {
        codeHash: params.codeHash,
        expiresAt: params.expiresAt,
        attempts: 0,
        consumedAt: null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function getActivePhoneVerification(phoneNumber: string) {
  const rows = await db
    .select()
    .from(phoneVerifications)
    .where(and(eq(phoneVerifications.phoneNumber, phoneNumber), isNull(phoneVerifications.consumedAt)))
    .limit(1);
  return rows[0] ?? null;
}

export async function consumePhoneVerification(id: number) {
  const [row] = await db
    .update(phoneVerifications)
    .set({ consumedAt: new Date() })
    .where(eq(phoneVerifications.id, id))
    .returning();
  return row;
}

export async function recordVerificationAttempt(id: number, attempts: number) {
  const [row] = await db
    .update(phoneVerifications)
    .set({ attempts, updatedAt: new Date() })
    .where(eq(phoneVerifications.id, id))
    .returning();
  return row;
}

/* -------------------------------------------------------------- dashboard */

export async function getDashboardData(userId: number) {
  await ensureDefaultHealthState(userId);

  const [snapshotRow] = await db
    .select()
    .from(healthSnapshots)
    .where(eq(healthSnapshots.userId, userId))
    .limit(1);

  const symptoms = await db
    .select()
    .from(symptomChecks)
    .where(eq(symptomChecks.userId, userId))
    .orderBy(desc(symptomChecks.createdAt))
    .limit(5);

  const reports = await db
    .select()
    .from(medicalReports)
    .where(eq(medicalReports.userId, userId))
    .orderBy(desc(medicalReports.createdAt))
    .limit(5);

  const consults = await db
    .select()
    .from(consultMessages)
    .where(eq(consultMessages.userId, userId))
    .orderBy(consultMessages.createdAt)
    .limit(30);

  const appointments_ = await db
    .select({
      id: appointments.id,
      doctorId: appointments.doctorId,
      scheduledFor: appointments.scheduledFor,
      reason: appointments.reason,
      status: appointments.status,
      createdAt: appointments.createdAt,
      doctorName: doctors.fullName,
      doctorSpecialty: doctors.specialty,
      doctorFacility: doctors.facility,
    })
    .from(appointments)
    .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
    .where(eq(appointments.userId, userId))
    .orderBy(desc(appointments.scheduledFor))
    .limit(10);

  return {
    snapshot: snapshotRow,
    symptomChecks: symptoms,
    medicalReports: reports,
    consultMessages: consults,
    appointments: appointments_,
  };
}

export async function updateHealthSnapshot(
  userId: number,
  patch: Partial<{
    heartRateBpm: number;
    dailySteps: number;
    sleepHours: string;
    hydrationMl: number;
  }>,
) {
  await ensureDefaultHealthState(userId);
  const [current] = await db
    .select()
    .from(healthSnapshots)
    .where(eq(healthSnapshots.userId, userId))
    .limit(1);

  const nextHeartRate = patch.heartRateBpm ?? current.heartRateBpm;
  const nextSteps = patch.dailySteps ?? current.dailySteps;
  const nextSleep = patch.sleepHours ?? current.sleepHours;
  const nextHydration = patch.hydrationMl ?? current.hydrationMl;

  const wellnessScore = computeWellnessScore({
    heartRateBpm: nextHeartRate,
    dailySteps: nextSteps,
    sleepHours: parseFloat(nextSleep) || 7.5,
    hydrationMl: nextHydration,
  });

  const [updated] = await db
    .update(healthSnapshots)
    .set({
      heartRateBpm: nextHeartRate,
      dailySteps: nextSteps,
      sleepHours: nextSleep,
      hydrationMl: nextHydration,
      wellnessScore,
      updatedAt: new Date(),
    })
    .where(eq(healthSnapshots.userId, userId))
    .returning();

  return updated;
}

export async function saveSymptomCheck(params: {
  userId: number;
  symptomsText: string;
  severity: string;
  aiGuidance: string;
}) {
  const [row] = await db.insert(symptomChecks).values(params).returning();
  return row;
}

export async function saveMedicalReport(params: {
  userId: number;
  title: string;
  rawNotes: string;
  aiSummary: string;
}) {
  const [row] = await db.insert(medicalReports).values(params).returning();
  return row;
}

export async function saveConsultTurn(params: {
  userId: number;
  userText: string;
  assistantText: string;
}) {
  const inserted = await db
    .insert(consultMessages)
    .values([
      { userId: params.userId, role: 'user', content: params.userText },
      { userId: params.userId, role: 'assistant', content: params.assistantText },
    ])
    .returning();
  return inserted;
}

/* ------------------------------------------------------ doctors & bookings */

const DOCTOR_SEED = [
  {
    fullName: 'Dr. Aline Mukamana',
    specialty: 'General Medicine',
    facility: 'CHUK — Kigali University Teaching Hospital',
    district: 'Nyarugenge',
    languages: 'Kinyarwanda, English, French',
    availability: 'Mon–Fri · 08:00–16:00',
    consultationFeeRwf: 5000,
  },
  {
    fullName: 'Dr. Eric Nshuti',
    specialty: 'Cardiology',
    facility: 'King Faisal Hospital',
    district: 'Gasabo',
    languages: 'Kinyarwanda, English',
    availability: 'Mon, Wed, Fri · 09:00–15:00',
    consultationFeeRwf: 15000,
  },
  {
    fullName: 'Dr. Claudine Uwase',
    specialty: 'Paediatrics',
    facility: 'Rwamagana Provincial Hospital',
    district: 'Rwamagana',
    languages: 'Kinyarwanda, English',
    availability: 'Mon–Sat · 08:00–17:00',
    consultationFeeRwf: 3000,
  },
  {
    fullName: 'Dr. Patrick Habimana',
    specialty: 'Internal Medicine',
    facility: 'CHUB — Butare University Teaching Hospital',
    district: 'Huye',
    languages: 'Kinyarwanda, English, French',
    availability: 'Tue–Thu · 09:00–16:00',
    consultationFeeRwf: 8000,
  },
  {
    fullName: 'Dr. Josiane Ingabire',
    specialty: 'Obstetrics & Gynaecology',
    facility: 'Muhima District Hospital',
    district: 'Nyarugenge',
    languages: 'Kinyarwanda, English',
    availability: 'Mon–Fri · 08:00–15:00',
    consultationFeeRwf: 7000,
  },
  {
    fullName: 'Dr. Samuel Bizimana',
    specialty: 'Orthopaedics',
    facility: 'Kanombe Military Hospital',
    district: 'Kicukiro',
    languages: 'Kinyarwanda, English',
    availability: 'Mon–Thu · 09:00–14:00',
    consultationFeeRwf: 12000,
  },
];

export async function ensureDoctorDirectory() {
  const existing = await db.select({ id: doctors.id }).from(doctors).limit(1);
  if (existing.length > 0) return;
  await db.insert(doctors).values(DOCTOR_SEED).onConflictDoNothing();
}

export async function listDoctors() {
  await ensureDoctorDirectory();
  return db.select().from(doctors).orderBy(doctors.fullName);
}

export async function getDoctorById(id: number) {
  const rows = await db.select().from(doctors).where(eq(doctors.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createAppointment(params: {
  userId: number;
  doctorId: number;
  scheduledFor: Date;
  reason: string;
}) {
  const [row] = await db.insert(appointments).values(params).returning();
  return row;
}
