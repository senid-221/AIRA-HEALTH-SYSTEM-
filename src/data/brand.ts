import mascotImage from '@/src/assets/images/aira_mascot_robot_1797576249998.jpg';
import assistantImage from '@/src/assets/images/aira_assistant_portrait_1797587284710.jpg';

/** Product-level branding and copy shared across screens. */
export const BRAND = {
  name: 'AIRA Health',
  shortName: 'AIRA',
  tagline: 'Know what you are feeling — before you travel.',
  description:
    'Describe your symptoms in your own words. AIRA explains how urgent they are and helps you book the right available doctor when you need one.',
} as const;

/** 3D assistant mascot used as the onboarding hero visual. */
export const MASCOT_IMAGE_URL = mascotImage;

/** Assistant portrait used as a subtle brand visual on the auth screen. */
export const ASSISTANT_IMAGE_URL = assistantImage;
