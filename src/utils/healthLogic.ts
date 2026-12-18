export interface VitalInputs {
  heartRateBpm: number;
  dailySteps: number;
  sleepHours: number;
  hydrationMl: number;
  eveningMedTaken: boolean;
  focusProgress: number;
}

export interface AuthValidationResult {
  valid: boolean;
  error?: string;
  normalizedIdCard?: string;
  normalizedPhone?: string;
}

export function normalizeIdCard(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '');
}

export function normalizePhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s()-]/g, '');
  if (cleaned.startsWith('+250')) {
    return '+250' + cleaned.slice(4).replace(/\D/g, '');
  }
  if (cleaned.startsWith('250')) {
    return '+250' + cleaned.slice(3).replace(/\D/g, '');
  }
  if (cleaned.startsWith('0')) {
    return '+250' + cleaned.slice(1).replace(/\D/g, '');
  }
  if (cleaned.startsWith('+')) {
    return '+' + cleaned.slice(1).replace(/\D/g, '');
  }
  const digits = cleaned.replace(/\D/g, '');
  if (/^7[2389]\d{7}$/.test(digits)) {
    return '+250' + digits;
  }
  return digits;
}

export function validateCredentials(params: {
  idCardNumber: string;
  phoneNumber: string;
  passcode: string;
  fullName?: string;
  isRegister?: boolean;
}): AuthValidationResult {
  const idCard = normalizeIdCard(params.idCardNumber);
  const phone = normalizePhone(params.phoneNumber);
  const passcode = params.passcode.trim();

  if (!/^1\d{15}$/.test(idCard)) {
    return {
      valid: false,
      error: 'Rwandan National ID must be 16 digits starting with 1 (e.g. 1199880012345102).',
    };
  }

  if (!/^\+2507[2389]\d{7}$/.test(phone)) {
    return {
      valid: false,
      error: 'Enter a valid Rwandan phone number (e.g. +250 788 123 456 or 0788 123 456).',
    };
  }

  if (!/^\d{6}$/.test(passcode)) {
    return {
      valid: false,
      error: 'Passcode must be exactly 6 digits.',
    };
  }

  if (params.isRegister && params.fullName !== undefined) {
    const trimmedName = params.fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      return {
        valid: false,
        error: 'Full name must be between 2 and 60 characters.',
      };
    }
  }

  return {
    valid: true,
    normalizedIdCard: idCard,
    normalizedPhone: phone,
  };
}

export function computeWellnessScore(vitals: VitalInputs): number {
  // Heart rate score (optimal resting 58–82 bpm)
  const hrDiff =
    vitals.heartRateBpm >= 58 && vitals.heartRateBpm <= 82
      ? 0
      : Math.min(30, Math.abs(vitals.heartRateBpm - 70));
  const hrScore = Math.max(0, 25 - hrDiff * 0.8);

  // Steps score (target 10,000 steps)
  const stepsRatio = Math.min(1, Math.max(0, vitals.dailySteps) / 10000);
  const stepsScore = stepsRatio * 25;

  // Sleep score (optimal 7.0–8.5 hrs)
  const sleepDiff =
    vitals.sleepHours >= 7 && vitals.sleepHours <= 8.5
      ? 0
      : Math.abs(vitals.sleepHours - 7.75);
  const sleepScore = Math.max(0, 25 - sleepDiff * 6);

  // Hydration & daily routine score (target 2000 ml + med + focus)
  const hydrationScore = Math.min(1, Math.max(0, vitals.hydrationMl) / 2000) * 12;
  const medScore = vitals.eveningMedTaken ? 7 : 2;
  const focusScore = (Math.min(100, Math.max(0, vitals.focusProgress)) / 100) * 6;

  return Math.round(
    Math.min(100, Math.max(10, hrScore + stepsScore + sleepScore + hydrationScore + medScore + focusScore)),
  );
}

export function computeBmi(weightKg: number, heightCm: number): {
  bmi: number;
  category: 'Underweight' | 'Healthy Weight' | 'Overweight' | 'Obesity';
} {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new Error('Weight and height must be positive numbers.');
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let category: 'Underweight' | 'Healthy Weight' | 'Overweight' | 'Obesity' = 'Healthy Weight';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Healthy Weight';
  else if (bmi < 30) category = 'Overweight';
  else category = 'Obesity';
  return { bmi, category };
}

export function parseWeeklySteps(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 7) {
      return parsed.map((n) => Math.max(0, Number(n) || 0));
    }
  } catch {
    // Fallback below
  }
  return [5400, 6800, 7200, 8100, 9200, 7900, 8400];
}
