import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createOAuthState,
  createPhoneVerificationToken,
  createSessionToken,
  hashSecret,
  verifyOAuthState,
  verifyPasscode,
  verifyPhoneVerificationToken,
  hashPasscode,
  verifySecret,
} from './src/lib/session.ts';
import {
  buildOtpMessage,
  generateOtpCode,
  normalizeOtpCode,
  OTP_CONFIG,
} from './src/lib/otp.ts';
import { isSmsConfigured, sendSms, SmsDeliveryError } from './src/lib/sms.ts';
import {
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  GoogleAuthError,
  getGoogleRedirectUri,
  isGoogleConfigured,
} from './src/lib/google-oauth.ts';
import {
  consumePhoneVerification,
  createAppointment,
  createCredentialUser,
  getActivePhoneVerification,
  getDashboardData,
  getDoctorById,
  getUserByIdCard,
  getUserByPhone,
  listDoctors,
  recordVerificationAttempt,
  saveConsultTurn,
  saveMedicalReport,
  saveSymptomCheck,
  updateHealthSnapshot,
  updateUserProfile,
  upsertGoogleUser,
  upsertPhoneVerification,
} from './src/db/queries.ts';
import {
  analyzeMedicalReport,
  GeminiServiceError,
  runHealthConsult,
  runSymptomTriage,
} from './src/lib/gemini.ts';
import {
  isValidRwandanPhone,
  normalizePhone,
  recommendSpecialty,
  validateCredentials,
} from './src/utils/healthLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

function publicUser(user: {
  id: number;
  uid: string;
  fullName: string;
  idCardNumber: string | null;
  phoneNumber: string | null;
  email: string;
  avatarUrl: string;
}) {
  return {
    id: user.id,
    uid: user.uid,
    fullName: user.fullName,
    idCardNumber: user.idCardNumber,
    phoneNumber: user.phoneNumber,
    email: user.email,
    avatarUrl: user.avatarUrl,
  };
}

function appBaseUrl(): string {
  return process.env['APP_URL']?.trim().replace(/\/+$/, '') || 'http://localhost:3000';
}

/* ------------------------------------------------------------------ basics */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Lets the client know which sign-in options are actually available.
app.get('/api/config', (_req, res) => {
  res.json({
    googleSignInEnabled: isGoogleConfigured(),
    smsConfigured: isSmsConfigured(),
  });
});

/* ------------------------------------------------------- phone OTP + SMS */

// Request a one-time passcode for a phone number (used before registration).
app.post('/api/auth/otp/request', async (req, res) => {
  try {
    const phone = normalizePhone(String(req.body?.phoneNumber ?? ''));
    if (!isValidRwandanPhone(phone)) {
      res.status(400).json({ error: 'Enter a valid Rwandan phone number.' });
      return;
    }

    const existing = await getUserByPhone(phone);
    if (existing) {
      res
        .status(409)
        .json({ error: 'This phone number is already registered. Please sign in instead.' });
      return;
    }

    const active = await getActivePhoneVerification(phone);
    if (active && active.updatedAt && Date.now() - active.updatedAt.getTime() < OTP_CONFIG.resendCooldownMs) {
      const wait = Math.ceil(
        (OTP_CONFIG.resendCooldownMs - (Date.now() - active.updatedAt.getTime())) / 1000,
      );
      res.status(429).json({ error: `Please wait ${wait}s before requesting a new code.` });
      return;
    }

    const code = generateOtpCode();
    await upsertPhoneVerification({
      phoneNumber: phone,
      codeHash: hashSecret(code),
      expiresAt: new Date(Date.now() + OTP_CONFIG.ttlMs),
    });

    const delivery = await sendSms(phone, buildOtpMessage(code));

    res.json({
      sent: true,
      devMode: delivery.dev,
      // Only surfaced when no real gateway is configured, so local testing works.
      ...(delivery.dev ? { devCode: code } : {}),
    });
  } catch (error) {
    if (error instanceof SmsDeliveryError) {
      res.status(502).json({ error: error.message });
      return;
    }
    console.error('OTP request failed:', error);
    res.status(500).json({ error: 'Could not send a verification code. Please try again.' });
  }
});

// Verify the one-time passcode and return a short-lived phone proof token.
app.post('/api/auth/otp/verify', async (req, res) => {
  try {
    const phone = normalizePhone(String(req.body?.phoneNumber ?? ''));
    const code = normalizeOtpCode(String(req.body?.code ?? ''));

    if (!isValidRwandanPhone(phone)) {
      res.status(400).json({ error: 'Enter a valid Rwandan phone number.' });
      return;
    }
    if (code.length !== OTP_CONFIG.length) {
      res.status(400).json({ error: `Enter the ${OTP_CONFIG.length}-digit code from the SMS.` });
      return;
    }

    const record = await getActivePhoneVerification(phone);
    if (!record) {
      res.status(400).json({ error: 'No active code found. Please request a new one.' });
      return;
    }
    if (record.expiresAt.getTime() < Date.now()) {
      res.status(410).json({ error: 'This code has expired. Please request a new one.' });
      return;
    }
    if (record.attempts >= OTP_CONFIG.maxAttempts) {
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
      return;
    }

    if (!verifySecret(code, record.codeHash)) {
      await recordVerificationAttempt(record.id, record.attempts + 1);
      const remaining = OTP_CONFIG.maxAttempts - (record.attempts + 1);
      res.status(400).json({
        error: remaining > 0 ? `Incorrect code. ${remaining} attempt(s) left.` : 'Incorrect code. Please request a new one.',
      });
      return;
    }

    await consumePhoneVerification(record.id);
    res.json({ verified: true, verificationToken: createPhoneVerificationToken(phone) });
  } catch (error) {
    console.error('OTP verification failed:', error);
    res.status(500).json({ error: 'Could not verify the code. Please try again.' });
  }
});

/* ------------------------------------------------------------- credential */

app.post('/api/auth/register', async (req, res) => {
  try {
    const { idCardNumber, phoneNumber, passcode, fullName, verificationToken } = req.body ?? {};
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

    const provenPhone = verifyPhoneVerificationToken(String(verificationToken ?? ''));
    if (!provenPhone || provenPhone !== validation.normalizedPhone) {
      res.status(403).json({ error: 'Please verify your phone number with the SMS code first.' });
      return;
    }

    if (await getUserByIdCard(validation.normalizedIdCard)) {
      res.status(409).json({ error: 'An account with this ID card number already exists.' });
      return;
    }
    if (await getUserByPhone(validation.normalizedPhone)) {
      res.status(409).json({ error: 'An account with this phone number already exists.' });
      return;
    }

    const user = await createCredentialUser({
      idCardNumber: validation.normalizedIdCard,
      phoneNumber: validation.normalizedPhone,
      passcodeHash: hashPasscode(String(passcode).trim()),
      fullName: String(fullName).trim(),
    });

    const token = createSessionToken({ uid: user.uid, userId: user.id });
    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    console.error('Registration failed:', error);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const phone = normalizePhone(String(req.body?.phoneNumber ?? ''));
    const passcode = String(req.body?.passcode ?? '').trim();

    if (!isValidRwandanPhone(phone) || !/^\d{6}$/.test(passcode)) {
      res.status(400).json({ error: 'Enter your Rwandan phone number and 6-digit passcode.' });
      return;
    }

    const user = await getUserByPhone(phone);
    if (!user || !user.passcodeHash || !verifyPasscode(passcode, user.passcodeHash)) {
      res.status(401).json({ error: 'Phone number or passcode is incorrect.' });
      return;
    }

    const token = createSessionToken({ uid: user.uid, userId: user.id });
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

/* ---------------------------------------------------------- Google OAuth */

app.get('/api/auth/google/start', (_req, res) => {
  if (!isGoogleConfigured()) {
    res.status(503).send('Google sign-in is not configured on this server.');
    return;
  }
  res.redirect(buildGoogleAuthUrl(createOAuthState()));
});

app.get('/api/auth/google/callback', async (req, res) => {
  const redirectToApp = (params: Record<string, string>) => {
    const url = new URL(appBaseUrl());
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    res.redirect(url.toString());
  };

  try {
    const code = String(req.query['code'] ?? '');
    const state = String(req.query['state'] ?? '');

    if (req.query['error']) {
      redirectToApp({ authError: 'Google sign-in was cancelled.' });
      return;
    }
    if (!code || !verifyOAuthState(state)) {
      redirectToApp({ authError: 'Invalid Google sign-in response. Please try again.' });
      return;
    }

    const profile = await exchangeGoogleCode(code);
    const user = await upsertGoogleUser(profile);
    const token = createSessionToken({ uid: user.uid, userId: user.id });
    redirectToApp({ authToken: token });
  } catch (error) {
    const message =
      error instanceof GoogleAuthError ? error.message : 'Google sign-in failed. Please try again.';
    console.error('Google OAuth callback failed:', error);
    redirectToApp({ authError: message });
  }
});

/* -------------------------------------------------------------- account */

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const data = await getDashboardData(authUser.id);
    res.json({ user: authUser, ...data });
  } catch (error) {
    console.error('Dashboard load failed:', error);
    res.status(500).json({ error: 'Failed to load your health space.' });
  }
});

app.patch('/api/dashboard/vitals', requireAuth, async (req: AuthRequest, res) => {
  try {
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

    const updated = await updateHealthSnapshot(req.authUser!.id, patch);
    res.json({ snapshot: updated });
  } catch (error) {
    console.error('Vitals update failed:', error);
    res.status(500).json({ error: 'Failed to update your vitals.' });
  }
});

app.patch('/api/user/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const patch: Partial<{ fullName: string; avatarUrl: string }> = {};
    const { fullName, avatarUrl } = req.body ?? {};

    if (typeof fullName === 'string' && fullName.trim().length >= 2 && fullName.trim().length <= 60) {
      patch.fullName = fullName.trim();
    }
    if (
      typeof avatarUrl === 'string' &&
      avatarUrl.length < 2_500_000 &&
      (avatarUrl === '' || avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('https://'))
    ) {
      patch.avatarUrl = avatarUrl;
    }

    const updated = await updateUserProfile(req.authUser!.id, patch);
    res.json({ user: publicUser(updated) });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update your profile.' });
  }
});

/* -------------------------------------------------------------- AI tools */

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

    const guidance = await runSymptomTriage({ symptomsText, vitalsContext });
    const recommends = recommendSpecialty(symptomsText, guidance.severity);

    const saved = await saveSymptomCheck({
      userId: authUser.id,
      symptomsText,
      severity: guidance.severity,
      aiGuidance: JSON.stringify(guidance),
    });

    res.json({ check: saved, guidance, recommendedSpecialty: recommends });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Symptom check failed:', error);
    res.status(500).json({ error: 'Unable to process your symptom check.' });
  }
});

app.post('/api/ai/analyze-report', requireAuth, async (req: AuthRequest, res) => {
  try {
    const reportText = String(req.body?.reportText ?? '').trim();
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : undefined;
    const imageMimeType =
      typeof req.body?.imageMimeType === 'string' ? req.body.imageMimeType : undefined;

    if (!reportText && !imageBase64) {
      res.status(400).json({ error: 'Provide report notes or upload a report image.' });
      return;
    }

    const analysis = await analyzeMedicalReport({ reportText, imageBase64, imageMimeType });
    const saved = await saveMedicalReport({
      userId: req.authUser!.id,
      title: analysis.title,
      rawNotes: reportText || 'Uploaded medical report image',
      aiSummary: JSON.stringify(analysis),
    });

    res.json({ report: saved, analysis });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Medical report analysis failed:', error);
    res.status(500).json({ error: 'Unable to analyze the report.' });
  }
});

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

    const reply = await runHealthConsult({
      vitalsContext,
      history: dashboard.consultMessages.map((m) => ({ role: m.role, content: m.content })),
      userMessage: message,
    });

    const saved = await saveConsultTurn({
      userId: authUser.id,
      userText: message,
      assistantText: reply,
    });

    res.json({ messages: saved, reply });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Consult chat failed:', error);
    res.status(500).json({ error: 'Unable to complete the consultation.' });
  }
});

/* ------------------------------------------------------ doctors & booking */

app.get('/api/doctors', requireAuth, async (_req, res) => {
  try {
    res.json({ doctors: await listDoctors() });
  } catch (error) {
    console.error('Doctor directory failed:', error);
    res.status(500).json({ error: 'Unable to load available doctors.' });
  }
});

app.post('/api/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    const authUser = req.authUser!;
    const doctorId = Number(req.body?.doctorId);
    const scheduledForRaw = String(req.body?.scheduledFor ?? '');
    const reason = String(req.body?.reason ?? '').slice(0, 300);

    const scheduledFor = new Date(scheduledForRaw);
    if (!Number.isInteger(doctorId) || Number.isNaN(scheduledFor.getTime())) {
      res.status(400).json({ error: 'Select a doctor and a valid appointment date and time.' });
      return;
    }
    if (scheduledFor.getTime() < Date.now() - 60_000) {
      res.status(400).json({ error: 'Please choose a future appointment time.' });
      return;
    }

    const doctor = await getDoctorById(doctorId);
    if (!doctor) {
      res.status(404).json({ error: 'That doctor is no longer available.' });
      return;
    }

    const appointment = await createAppointment({
      userId: authUser.id,
      doctorId,
      scheduledFor,
      reason,
    });

    // Confirmation SMS (best-effort: never blocks the booking).
    if (authUser.phoneNumber) {
      const when = scheduledFor.toLocaleString('en-GB', { timeZone: 'Africa/Kigali' });
      sendSms(
        authUser.phoneNumber,
        `AIRA Health: appointment confirmed with ${doctor.fullName} (${doctor.specialty}) on ${when} at ${doctor.facility}.`,
      ).catch((error) => console.warn('Appointment SMS not sent:', error));
    }

    res.status(201).json({ appointment });
  } catch (error) {
    console.error('Appointment booking failed:', error);
    res.status(500).json({ error: 'Could not book the appointment. Please try again.' });
  }
});

/* ------------------------------------------------------------ static/app */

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
    console.log(`AIRA Health server running on http://0.0.0.0:${port}`);
    if (!isSmsConfigured()) {
      console.log('SMS gateway not configured — one-time codes will be printed to this console.');
    }
    if (!isGoogleConfigured()) {
      console.log(`Google sign-in not configured. Redirect URI to register: ${getGoogleRedirectUri()}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
