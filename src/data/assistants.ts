import { Apple, HeartPulse, Leaf, Sparkles, type IconComponent } from '@/src/components/ui/icons';
import { ASSISTANT_IMAGE_URL } from '@/src/data/brand';

/**
 * The AI assistants a patient can choose from after signing in. Each one is a
 * focused AIRA persona: a general triage assistant plus three specialty
 * assistants for common everyday health concerns.
 */
export interface AssistantProfile {
  id: string;
  name: string;
  /** One-line role shown next to the name. */
  subtitle: string;
  specialty: string;
  description: string;
  /** Icon used to draw the avatar when no photo is provided. */
  icon: IconComponent;
  /** Tailwind gradient stops for the avatar and accent surfaces. */
  accent: string;
  avatarUrl?: string;
}

export const DEFAULT_ASSISTANT_ID = 'aira';

export const ASSISTANTS: AssistantProfile[] = [
  {
    id: 'aira',
    name: 'AIRA',
    subtitle: 'General health triage',
    specialty: 'Symptom Triage & Care Navigation',
    description:
      'Describe your symptoms and AIRA tells you how urgent they are, what to do next, and whether to see a doctor.',
    icon: Sparkles,
    accent: 'from-[#8977FA] to-[#DEA8EA]',
    avatarUrl: ASSISTANT_IMAGE_URL,
  },
  {
    id: 'wellness',
    name: 'AIRA Wellness',
    subtitle: 'Preventive & daily habits',
    specialty: 'Preventive Care & Habit Coaching',
    description:
      'Guidance on sleep, stress, activity and daily routines to help you stay well and avoid illness.',
    icon: Leaf,
    accent: 'from-[#34D399] to-[#0EA5E9]',
  },
  {
    id: 'cardio',
    name: 'AIRA Cardio',
    subtitle: 'Heart rate & sleep',
    specialty: 'Heart Rate & Restorative Sleep',
    description:
      'Explains heart-rate patterns, blood pressure readings and sleep quality, and when they need a doctor.',
    icon: HeartPulse,
    accent: 'from-[#FB7185] to-[#E11D48]',
  },
  {
    id: 'nutrition',
    name: 'AIRA Nutrition',
    subtitle: 'Diet & hydration',
    specialty: 'Metabolic Balance & Hydration',
    description:
      'Practical nutrition and hydration advice for everyday meals, energy levels and recovery.',
    icon: Apple,
    accent: 'from-[#FBBF24] to-[#F97316]',
  },
];

export function getAssistantById(id: string): AssistantProfile {
  return ASSISTANTS.find((a) => a.id === id) ?? ASSISTANTS[0];
}
