export interface UserAccount {
  id: number;
  uid: string;
  fullName: string;
  idCardNumber: string | null;
  phoneNumber: string | null;
  email: string;
  avatarUrl: string;
}

export interface HealthSnapshot {
  id: number;
  userId: number;
  wellnessScore: number;
  heartRateBpm: number;
  dailySteps: number;
  sleepHours: string;
  hydrationMl: number;
}

export interface SymptomCheckRecord {
  id: number;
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
  role: 'user' | 'assistant' | string;
  content: string;
  createdAt: string;
}

export interface Doctor {
  id: number;
  fullName: string;
  specialty: string;
  facility: string;
  district: string;
  languages: string;
  availability: string;
  consultationFeeRwf: number;
}

export interface AppointmentRecord {
  id: number;
  doctorId: number;
  scheduledFor: string;
  reason: string;
  status: string;
  createdAt: string;
  doctorName: string;
  doctorSpecialty: string;
  doctorFacility: string;
}

export interface DashboardPayload {
  user: UserAccount;
  snapshot: HealthSnapshot;
  symptomChecks: SymptomCheckRecord[];
  medicalReports: MedicalReportRecord[];
  consultMessages: ConsultMessageRecord[];
  appointments: AppointmentRecord[];
}
