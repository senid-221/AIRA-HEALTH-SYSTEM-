import type { AssistantProfile } from '@/src/types/health';

export const ASSISTANTS: AssistantProfile[] = [
  {
    id: 'aira',
    name: 'Aira Health',
    meetTitle: 'Meet Aira Health',
    subtitle: 'AI-Powered Health Support',
    specialty: 'General Clinical Triage & Daily Guidance',
    avatarUrl: '/src/assets/images/aira_assistant_portrait_1797587284710.jpg',
  },
  {
    id: 'maya',
    name: 'Dr. Maya Lin',
    meetTitle: 'Meet Dr. Maya Lin',
    subtitle: 'Preventive & Daily Wellness',
    specialty: 'Preventive Care & Habit Coaching',
    avatarUrl: '/src/assets/images/dr_maya_portrait_1797587285176.jpg',
  },
  {
    id: 'marcus',
    name: 'Dr. Marcus Vance',
    meetTitle: 'Meet Dr. Marcus Vance',
    subtitle: 'Cardio & Sleep Guidance',
    specialty: 'Heart Rate & Restorative Sleep',
    avatarUrl: '/src/assets/images/dr_marcus_portrait_1797587285641.jpg',
  },
  {
    id: 'elena',
    name: 'Dr. Elena Rossi',
    meetTitle: 'Meet Dr. Elena Rossi',
    subtitle: 'Nutrition & Metabolic Care',
    specialty: 'Metabolic Balance & Hydration',
    avatarUrl: '/src/assets/images/dr_elena_portrait_1797587283991.jpg',
  },
];

export const MASCOT_IMAGE_URL = '/src/assets/images/aira_mascot_robot_1797576249998.jpg';

export function getAssistantById(id: string): AssistantProfile {
  return ASSISTANTS.find((a) => a.id === id) ?? ASSISTANTS[0];
}
