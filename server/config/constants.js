import crypto from 'node:crypto';

// P0 required languages for MVP
export const P0_LANGUAGES = ['English', 'Hindi', 'Telugu', 'Tamil', 'Hinglish'];

// P1 languages (kept configurable, non-blocking for MVP)
export const P1_LANGUAGES = ['Kannada', 'Bengali'];

export const ALLOWED_LANGUAGES = [...P0_LANGUAGES, ...P1_LANGUAGES];

export const ALLOWED_TOPICS = [
  'Stress & Anxiety',
  'Body Image & Dysmorphia',
  'Addiction & Relapse Recovery',
  'Loneliness & Depression',
  'Family & Relationship Pressure',
  'Confidential Health Questions',
];

export const CRISIS_HELPLINES = [
  {
    name: 'Tele-MANAS (Govt of India)',
    number: '14416 / 1800-891-4416',
    availability: '24/7 Free • Multilingual',
    tel: '14416',
  },
  {
    name: 'KIRAN Mental Health Helpline',
    number: '1800-599-0019',
    availability: '24/7 Toll-Free • 13 Languages',
    tel: '18005990019',
  },
  {
    name: 'Vandrevala Foundation',
    number: '+91 9999 666 555',
    availability: '24/7 Calling & WhatsApp',
    tel: '+919999666555',
  },
  {
    name: 'AASRA Helpline',
    number: '+91 98204 66726',
    availability: '24/7 Confidential Helpline',
    tel: '+919820466726',
  },
];

// Retention policy constants (milliseconds / days)
export const SAFETY_EVENT_RETENTION_DAYS = 30;
export const CLOSED_ROOM_RETENTION_HOURS = 24;

const ALIAS_ADJECTIVES = [
  'Calm', 'Gentle', 'Silent', 'Amber', 'Brave', 'Silver',
  'Emerald', 'Serene', 'Quiet', 'Warm', 'Steady', 'Kind',
];
const ALIAS_NOUNS = [
  'Cedar', 'Lotus', 'River', 'Willow', 'Sprout', 'Pine',
  'Peak', 'Mist', 'Meadow', 'Breeze', 'Harbor', 'Lantern',
];
const ALIAS_EMOJIS = ['🌱', '🌿', '🌊', '🍃', '🕊️', '🌼', '☁️', '🌙'];

export function generateAnonymousAlias() {
  const adj = ALIAS_ADJECTIVES[crypto.randomInt(ALIAS_ADJECTIVES.length)];
  const noun = ALIAS_NOUNS[crypto.randomInt(ALIAS_NOUNS.length)];
  const suffix = crypto.randomInt(1000, 9999);
  const emoji = ALIAS_EMOJIS[crypto.randomInt(ALIAS_EMOJIS.length)];
  return { alias: `${adj} ${noun} #${suffix}`, emoji };
}
