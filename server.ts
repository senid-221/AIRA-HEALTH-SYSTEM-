import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { createSessionToken, hashPasscode, verifyPasscode } from './src/lib/session.ts';
import { validateCredentials } from './src/utils/healthLogic.ts';
import {
  createCredentialUser,
  getDashboardData,
  getUserByIdCard,
  getUserByPhone,
  saveConsultTurn,
  saveMedicalReport,
  saveSymptomCheck,
  updateHealthSnapshot,
  updateUserPreferences,
} from './src/db/queries.ts';
import {
  analyzeMedicalReport,
  GeminiServiceError,
  runHealthConsult,
  runSymptomTriage,
} from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ASSISTANT_PROFILES: Record<string, { name: string; specialty: string }> = {
  aira: { name: 'Aira Health', specialty: 'AI-Powered Health Support' },
  maya: { name: 'Dr. Maya Lin', specialty: 'Preventive & Daily Wellness' },
  marcus: { name: 'Dr. Marcus Vance', specialty: 'Cardio & Sleep Guidance' },
  elena: { name: 'Dr. Elena Rossi', specialty: 'Nutrition & Metabolic Care' },
};

const app = express();
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Register with ID Card Number, Phone Number, and 6-digit Passcode
app.post('/api/auth/register', async (req, res) => {
  try {
    const { idCardNumber, phoneNumber, passcode, fullName, selectedAssistant, avatarUrl } =
      req.body ?? {};
    const validation = validateCredentials({
      idCardNumber: String(idCardNumber ?? ''),
      phoneNumber: String(phoneNumber ?? ''),
      passcode: String(passcode ?? ''),
      fullName: String(fullName ?? ''),
      isRegister: true,
    });

    if (!validation.valid || !validation.normalizedIdCard || !validation.normalizedPhone) {
      res.status(400).json({ error: validation.error ?? 'Invalid registration details.' });
      return;
    }

    const existingId = await getUserByIdCard(validation.normalizedIdCard);
    if (existingId) {
      res.status(409).json({ error: 'An account with this ID card number already exists.' });
      return;
    }

    const existingPhone = await getUserByPhone(validation.normalizedPhone);
    if (existingPhone) {
      res.status(409).json({ error: 'An account with this phone number already exists.' });
      return;
    }

    const passcodeHash = hashPasscode(String(passcode).trim());
    const assistantKey =
      typeof selectedAssistant === 'string' && ASSISTANT_PROFILES[selectedAssistant]
        ? selectedAssistant
        : 'aira';

    const safeAvatarUrl =
      typeof avatarUrl === 'string' &&
      avatarUrl.length < 2_500_000 &&
      (avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('https://'))
        ? avatarUrl
        : '';

    const user = await createCredentialUser({
      idCardNumber: validation.normalizedIdCard,
      phoneNumber: validation.normalizedPhone,
      passcodeHash,
      fullName: String(fullName).trim(),
      selectedAssistant: assistantKey,
      avatarUrl: safeAvatarUrl,
    });

    const token = createSessionToken({ uid: user.uid, userId: user.id });
    res.status(201).json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        fullName: user.fullName,
        idCardNumber: user.idCardNumber,
        phoneNumber: user.phoneNumber,
        selectedAssistant: user.selectedAssistant,
        planTier: user.planTier,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error('Registration failed:', error);
    const message = error instanceof Error ? error.message : 'Registration failed.';
    res.status(500).json({ error: message });
  }
});

// Login with ID Card Number, Phone Number, and 6-digit Passcode
app.post('/api/auth/login', async (req, res) => {
  try {
    const { idCardNumber, phoneNumber, passcode } = req.body ?? {};
    const validation = validateCredentials({
      idCardNumber: String(idCardNumber ?? ''),
      phoneNumber: String(phoneNumber ?? ''),
      passcode: String(passcode ?? ''),
      isRegister: false,
    });

    if (!validation.valid || !validation.normalizedIdCard || !validation.normalizedPhone) {
      res.status(400).json({ error: validation.error ?? 'Invalid login details.' });
      return;
    }

    const user = await getUserByIdCard(validation.normalizedIdCard);
    if (
      !user ||
      user.phoneNumber !== validation.normalizedPhone ||
      !user.passcodeHash ||
      !verifyPasscode(String(passcode).trim(), user.passcodeHash)
    ) {
      res.status(401).json({ error: 'ID card number, phone number, or passcode is incorrect.' });
      return;
    }

    const token = createSessionToken({ uid: user.uid, userId: user.id });
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        fullName: user.fullName,
        idCardNumber: user.idCardNumber,
        phoneNumber: user.phoneNumber,
        selectedAssistant: user.selectedAssistant,
        planTier: user.planTier,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error('Login failed:', error);
    const message = error instanceof Error ? error.message : 'Sign in failed.';
    res.status(500).json({ error: message });
  }
});

// Authenticated dashboard state
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const data = await getDashboardData(authUser.id);
    res.json({ user: authUser, ...data });
  } catch (error) {
    console.error('Dashboard load failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to load dashboard.';
    res.status(500).json({ error: message });
  }
});

// Update vitals, focus progress, hydration, or medication toggle
app.patch('/api/dashboard/vitals', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const body = req.body ?? {};
    const patch: Record<string, unknown> = {};

    if (typeof body.heartRateBpm === 'number' && body.heartRateBpm >= 35 && body.heartRateBpm <= 220) {
      patch.heartRateBpm = Math.round(body.heartRateBpm);
    }
    if (typeof body.dailySteps === 'number' && body.dailySteps >= 0 && body.dailySteps <= 100000) {
      patch.dailySteps = Math.round(body.dailySteps);
    }
    if (typeof body.sleepHours === 'string' && /^\d{1,2}(\.\d)?$/.test(body.sleepHours.trim())) {
      patch.sleepHours = body.sleepHours.trim();
    }
    if (typeof body.hydrationMl === 'number' && body.hydrationMl >= 0 && body.hydrationMl <= 8000) {
      patch.hydrationMl = Math.round(body.hydrationMl);
    }
    if (typeof body.focusProgress === 'number' && body.focusProgress >= 0 && body.focusProgress <= 100) {
      patch.focusProgress = Math.round(body.focusProgress);
    }
    if (typeof body.streakDays === 'number' && body.streakDays >= 0 && body.streakDays <= 3650) {
      patch.streakDays = Math.round(body.streakDays);
    }
    if (typeof body.eveningMedTaken === 'boolean') {
      patch.eveningMedTaken = body.eveningMedTaken;
    }

    const activityEntry =
      body.activityTitle && typeof body.activityTitle === 'string'
        ? {
            category: String(body.activityCategory ?? 'check-in'),
            title: String(body.activityTitle).slice(0, 60),
            subtitle: String(body.activitySubtitle ?? 'Updated health record').slice(0, 100),
            metricLabel: String(body.activityMetric ?? '').slice(0, 24),
          }
        : undefined;

    const updated = await updateHealthSnapshot(authUser.id, patch, activityEntry);
    res.json({ snapshot: updated });
  } catch (error) {
    console.error('Vitals update failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to update vitals.';
    res.status(500).json({ error: message });
  }
});

// Update user assistant selection, plan tier, or profile photo
app.patch('/api/user/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const { selectedAssistant, planTier, avatarUrl } = req.body ?? {};
    const patch: Partial<{ selectedAssistant: string; planTier: string; avatarUrl: string }> = {};

    if (typeof selectedAssistant === 'string' && ASSISTANT_PROFILES[selectedAssistant]) {
      patch.selectedAssistant = selectedAssistant;
    }
    if (planTier === 'free' || planTier === 'pro') {
      patch.planTier = planTier;
    }
    if (
      typeof avatarUrl === 'string' &&
      avatarUrl.length < 2_500_000 &&
      (avatarUrl === '' || avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('https://'))
    ) {
      patch.avatarUrl = avatarUrl;
    }

    const updated = await updateUserPreferences(authUser.id, patch);
    res.json({ user: updated });
  } catch (error) {
    console.error('Preferences update failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to update preferences.';
    res.status(500).json({ error: message });
  }
});

// AI Symptom Voice Assistant triage
app.post('/api/ai/symptom-check', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const symptomsText = String(req.body?.symptomsText ?? '').trim();
    if (symptomsText.length < 3) {
      res.status(400).json({ error: 'Please describe your symptoms first.' });
      return;
    }

    const dashboard = await getDashboardData(authUser.id);
    const snap = dashboard.snapshot;
    const vitalsContext = `Heart rate ${snap.heartRateBpm} bpm, Steps ${snap.dailySteps}, Sleep ${snap.sleepHours} hrs, Wellness score ${snap.wellnessScore}`;
    const assistant = ASSISTANT_PROFILES[authUser.selectedAssistant] ?? ASSISTANT_PROFILES.aira;

    const guidance = await runSymptomTriage({
      symptomsText,
      assistantName: assistant.name,
      vitalsContext,
    });

    const saved = await saveSymptomCheck({
      userId: authUser.id,
      assistantId: authUser.selectedAssistant,
      symptomsText,
      severity: guidance.severity,
      aiGuidance: JSON.stringify(guidance),
    });

    res.json({ check: saved, guidance });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      console.warn(`Symptom check AI error (${error.statusCode}): ${error.message}`);
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Unable to process symptom check.';
    console.error(`Symptom check failed: ${message}`);
    res.status(500).json({ error: message });
  }
});

// AI Medical Report Scanner
app.post('/api/ai/analyze-report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const reportText = String(req.body?.reportText ?? '').trim();
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : undefined;

    if (!reportText && !imageBase64) {
      res.status(400).json({ error: 'Provide report notes or upload a report image.' });
      return;
    }

    const analysis = await analyzeMedicalReport({
      reportText,
      imageBase64,
      imageMimeType,
    });

    const saved = await saveMedicalReport({
      userId: authUser.id,
      title: analysis.title,
      rawNotes: reportText || 'Uploaded medical report image',
      aiSummary: JSON.stringify(analysis),
    });

    res.json({ report: saved, analysis });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      console.warn(`Medical report AI error (${error.statusCode}): ${error.message}`);
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Unable to analyze report.';
    console.error(`Medical report analysis failed: ${message}`);
    res.status(500).json({ error: message });
  }
});

// AI Health Consult multi-turn chat
app.post('/api/ai/consult', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const message = String(req.body?.message ?? '').trim();
    if (!message) {
      res.status(400).json({ error: 'Please enter a health question.' });
      return;
    }

    const dashboard = await getDashboardData(authUser.id);
    const snap = dashboard.snapshot;
    const vitalsContext = `Heart rate ${snap.heartRateBpm} bpm, Steps ${snap.dailySteps}, Sleep ${snap.sleepHours} hrs, Hydration ${snap.hydrationMl} ml`;
    const assistant = ASSISTANT_PROFILES[authUser.selectedAssistant] ?? ASSISTANT_PROFILES.aira;

    const reply = await runHealthConsult({
      assistantName: assistant.name,
      specialty: assistant.specialty,
      vitalsContext,
      history: dashboard.consultMessages.map((m) => ({ role: m.role, content: m.content })),
      userMessage: message,
    });

    const saved = await saveConsultTurn({
      userId: authUser.id,
      assistantId: authUser.selectedAssistant,
      userText: message,
      assistantText: reply,
    });

    res.json({ messages: saved, reply });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      console.warn(`Consult AI error (${error.statusCode}): ${error.message}`);
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    const message = error instanceof Error ? error.message : 'Unable to complete consultation.';
    console.error(`Consult chat failed: ${message}`);
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env['PORT'] ?? 3000);
  if (process.env['NODE_ENV'] === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Aira Health server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
