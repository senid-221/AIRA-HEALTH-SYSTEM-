import { desc, eq } from 'drizzle-orm';
import crypto from 'node:crypto';
import { db } from './index.ts';
import {
  consultMessages,
  healthActivities,
  healthSnapshots,
  medicalReports,
  symptomChecks,
  users,
} from './schema.ts';
import { computeWellnessScore, parseWeeklySteps } from '../utils/healthLogic.ts';

async function ensureDefaultHealthState(userId: number) {
  const existingSnapshot = await db
    .select()
    .from(healthSnapshots)
    .where(eq(healthSnapshots.userId, userId))
    .limit(1);

  if (existingSnapshot.length === 0) {
    await db.insert(healthSnapshots).values({ userId }).onConflictDoNothing();
  }

  const existingActivities = await db
    .select()
    .from(healthActivities)
    .where(eq(healthActivities.userId, userId))
    .limit(1);

  if (existingActivities.length === 0) {
    await db.insert(healthActivities).values([
      {
        userId,
        category: 'check-in',
        title: 'Morning check-in',
        subtitle: 'Balanced vitals & resting heart rate',
        metricLabel: '72 bpm',
      },
      {
        userId,
        category: 'hydration',
        title: 'Hydration goal',
        subtitle: '1,650 ml logged today',
        metricLabel: '83%',
      },
    ]);
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserByIdCard(idCardNumber: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.idCardNumber, idCardNumber))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByIdCard:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserByPhone(phoneNumber: string) {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.phoneNumber, phoneNumber))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getUserByPhone:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createCredentialUser(params: {
  idCardNumber: string;
  phoneNumber: string;
  passcodeHash: string;
  fullName: string;
  selectedAssistant: string;
  avatarUrl?: string;
}) {
  try {
    const uid = `cred_${crypto.randomUUID()}`;
    const inserted = await db
      .insert(users)
      .values({
        uid,
        idCardNumber: params.idCardNumber,
        phoneNumber: params.phoneNumber,
        passcodeHash: params.passcodeHash,
        fullName: params.fullName,
        selectedAssistant: params.selectedAssistant,
        avatarUrl: params.avatarUrl ?? '',
      })
      .returning();

    const user = inserted[0];
    await ensureDefaultHealthState(user.id);
    return user;
  } catch (error) {
    console.error('Database insert failed in createCredentialUser:', error);
    throw new Error('Account creation failed. Please check your details.', { cause: error });
  }
}

export async function upsertFirebaseUser(params: {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}) {
  try {
    const updateSet: { email: string; fullName?: string; avatarUrl?: string } = {
      email: params.email,
    };
    if (params.fullName) {
      updateSet.fullName = params.fullName;
    }
    if (params.avatarUrl) {
      updateSet.avatarUrl = params.avatarUrl;
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        fullName: params.fullName,
        avatarUrl: params.avatarUrl ?? '',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: updateSet,
      })
      .returning();

    const user = inserted[0];
    await ensureDefaultHealthState(user.id);
    return user;
  } catch (error) {
    console.error('Database upsert failed in upsertFirebaseUser:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getDashboardData(userId: number) {
  try {
    await ensureDefaultHealthState(userId);

    const [snapshotRow] = await db
      .select()
      .from(healthSnapshots)
      .where(eq(healthSnapshots.userId, userId))
      .limit(1);

    const activities = await db
      .select()
      .from(healthActivities)
      .where(eq(healthActivities.userId, userId))
      .orderBy(desc(healthActivities.createdAt))
      .limit(8);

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

    return {
      snapshot: snapshotRow,
      activities,
      symptomChecks: symptoms,
      medicalReports: reports,
      consultMessages: consults,
    };
  } catch (error) {
    console.error('Database query failed in getDashboardData:', error);
    throw new Error('Unable to load health dashboard.', { cause: error });
  }
}

export async function updateHealthSnapshot(
  userId: number,
  patch: Partial<{
    heartRateBpm: number;
    dailySteps: number;
    sleepHours: string;
    focusProgress: number;
    streakDays: number;
    eveningMedTaken: boolean;
    hydrationMl: number;
  }>,
  activityEntry?: {
    category: string;
    title: string;
    subtitle: string;
    metricLabel: string;
  },
) {
  try {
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
    const nextMed = patch.eveningMedTaken ?? current.eveningMedTaken;
    const nextFocus = patch.focusProgress ?? current.focusProgress;
    const nextStreak = patch.streakDays ?? current.streakDays;

    const weeklyArr = parseWeeklySteps(current.weeklySteps);
    weeklyArr[6] = nextSteps;

    const wellnessScore = computeWellnessScore({
      heartRateBpm: nextHeartRate,
      dailySteps: nextSteps,
      sleepHours: parseFloat(nextSleep) || 7.5,
      hydrationMl: nextHydration,
      eveningMedTaken: nextMed,
      focusProgress: nextFocus,
    });

    const [updated] = await db
      .update(healthSnapshots)
      .set({
        heartRateBpm: nextHeartRate,
        dailySteps: nextSteps,
        sleepHours: nextSleep,
        hydrationMl: nextHydration,
        eveningMedTaken: nextMed,
        focusProgress: nextFocus,
        streakDays: nextStreak,
        weeklySteps: JSON.stringify(weeklyArr),
        wellnessScore,
        updatedAt: new Date(),
      })
      .where(eq(healthSnapshots.userId, userId))
      .returning();

    if (activityEntry) {
      await db.insert(healthActivities).values({
        userId,
        ...activityEntry,
      });
    }

    return updated;
  } catch (error) {
    console.error('Database update failed in updateHealthSnapshot:', error);
    throw new Error('Failed to update health metrics.', { cause: error });
  }
}

export async function updateUserPreferences(
  userId: number,
  patch: Partial<{
    selectedAssistant: string;
    planTier: string;
    fullName: string;
    avatarUrl: string;
  }>,
) {
  try {
    const [updated] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database update failed in updateUserPreferences:', error);
    throw new Error('Failed to update preferences.', { cause: error });
  }
}

export async function saveSymptomCheck(params: {
  userId: number;
  assistantId: string;
  symptomsText: string;
  severity: string;
  aiGuidance: string;
}) {
  try {
    const [row] = await db.insert(symptomChecks).values(params).returning();
    await db.insert(healthActivities).values({
      userId: params.userId,
      category: 'symptom',
      title: 'Voice symptom check',
      subtitle: params.symptomsText.slice(0, 68),
      metricLabel: params.severity,
    });
    return row;
  } catch (error) {
    console.error('Database insert failed in saveSymptomCheck:', error);
    throw new Error('Failed to save symptom check.', { cause: error });
  }
}

export async function saveMedicalReport(params: {
  userId: number;
  title: string;
  rawNotes: string;
  aiSummary: string;
}) {
  try {
    const [row] = await db.insert(medicalReports).values(params).returning();
    await db.insert(healthActivities).values({
      userId: params.userId,
      category: 'report',
      title: params.title,
      subtitle: 'Medical report scanned & summarized',
      metricLabel: 'Reviewed',
    });
    return row;
  } catch (error) {
    console.error('Database insert failed in saveMedicalReport:', error);
    throw new Error('Failed to save medical report.', { cause: error });
  }
}

export async function saveConsultTurn(params: {
  userId: number;
  assistantId: string;
  userText: string;
  assistantText: string;
}) {
  try {
    const inserted = await db
      .insert(consultMessages)
      .values([
        {
          userId: params.userId,
          assistantId: params.assistantId,
          role: 'user',
          content: params.userText,
        },
        {
          userId: params.userId,
          assistantId: params.assistantId,
          role: 'assistant',
          content: params.assistantText,
        },
      ])
      .returning();

    await db.insert(healthActivities).values({
      userId: params.userId,
      category: 'consult',
      title: 'Health consult',
      subtitle: params.userText.slice(0, 68),
      metricLabel: 'AI Reply',
    });

    return inserted;
  } catch (error) {
    console.error('Database insert failed in saveConsultTurn:', error);
    throw new Error('Failed to save consult message.', { cause: error });
  }
}
