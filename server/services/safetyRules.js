// Tier 1 deterministic multilingual safety screening (server-side).
// Fixes the broken Telugu regex from the Phase 0 audit (/चनिपोవాలి/i -> /చనిపోవాలి/i).
// High-risk messages are NEVER silently discarded; they return crisis-support flags.

const CRISIS_PATTERNS = [
  /\bsuicide\b/i,
  /\bcommit suicide\b/i,
  /\bkill myself\b/i,
  /\bend my life\b/i,
  /\bwant to die\b/i,
  /\bself[- ]?harm\b/i,
  /\bcut(ting)? myself\b/i,
  /\boverdose\b/i,
  /\bmarna chahta\b/i,
  /\bmarna chahti\b/i,
  /\bzindagi khatam\b/i,
  /आत्महत्या/i,
  /जान दे दूंगा/i,
  /जान दे दूंगी/i,
  /చనిపోవాలి/i,
  /ఆత్మహత్య/i,
  /தற்கொலை/i,
  /சாக வேண்டும்/i,
];

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;

export function normalizeForSafety(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(ZERO_WIDTH_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function runTier1SafetyRules(rawText) {
  const normalized = normalizeForSafety(rawText);
  let flagged = false;
  let redactedText = normalized;

  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(normalized)) {
      flagged = true;
      const globalPattern = new RegExp(
        pattern.source,
        pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
      );
      redactedText = redactedText.replace(globalPattern, '[REDACTED]');
    }
  }

  return {
    isSafe: !flagged,
    category: flagged ? 'self_harm' : 'none',
    severity: flagged ? 'high' : 'none',
    requiresHelpline: flagged,
    redactedText,
    detectedBy: 'rule_tier1',
    detectorVersion: 'rules-v1.0',
  };
}
