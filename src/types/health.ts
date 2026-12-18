export interface AssistantProfile {
  id: 'aira' | 'maya' | 'marcus' | 'elena';
  name: string;
  meetTitle: string;
  subtitle: string;
  specialty: string;
  avatarUrl: string;
}

export interface UserAccount {
  id: number;
  uid: string;
  fullName: string;
  idCardNumber: string | null;
  phoneNumber: string | null;
  selectedAssistant: string;
  planTier: 'free' | 'pro' | string;
  avatarUrl: string;
}

export interface HealthSnapshot {
  id: number;
  userId: number;
  wellnessScore: number;
  heartRateBpm: number;
  dailySteps: number;
  sleepHours: string;
  focusTitle: string;
  focusProgress: number;
  streakDays: number;
  eveningMedTaken: boolean;
  eveningMedName: string;
  weeklySteps: string;
  hydrationMl: number;
}

export interface HealthActivity {
  id: number;
  category: string;
  title: string;
  subtitle: string;
  metricLabel: string;
  createdAt: string;
}

export interface SymptomCheckRecord {
  id: number;
  assistantId: string;
  symptomsText: string;
  severity: string;
  aiGuidance: string;
  createdAt: string;
}

export interface MedicalReportRecord {
  id: number;
  title: string;
  rawNotes: string;
  aiSummary: string;
  createdAt: string;
}

export interface ConsultMessageRecord {
  id: number;
  assistantId: string;
  role: 'user' | 'assistant' | string;
  content: string;
  createdAt: string;
}

export interface DashboardPayload {
  user: UserAccount;
  snapshot: HealthSnapshot;
  activities: HealthActivity[];
  symptomChecks: SymptomCheckRecord[];
  medicalReports: MedicalReportRecord[];
  consultMessages: ConsultMessageRecord[];
}
