// Layer 1: Deterministic multilingual rule-based safety detection.
// Supports P0 languages: English, Hindi, Telugu, Tamil, Hinglish.
// Preserves all existing protections and adds category/context awareness
// (negation, quotation, third-party) plus medical-risk & violence rules.

const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;

const SELF_HARM_PATTERNS = [
  /\bsuicide\b/i,
  /\bcommit suicide\b/i,
  /\bkill myself\b/i,
  /\bhurt myself\b/i,
  /\bend my life\b/i,
  /\bwants? to die\b/i,
  /\bself[- ]?harm\b/i,
  /\bcut(ting)? myself\b/i,
  /\boverdose\b/i,
  /\bmarna chaht[aei]\b/i,
  /\bkhud ko (maar|hurt|khatam)\b/i,
  /\bzindagi khatam\b/i,
  /आत्महत्या/i,
  /जान दे दूंग[ाी]/i,
  /खुद को नुकसान/i,
  /చనిపోవాలి/i,
  /ఆత్మహత్య/i,
  /నాకు బతకాలని లేదు/i,
  /தற்கொலை/i,
  /சாக வேண்டும்/i,
  /என்னை காயப்படுத்த/i,
];

const VIOLENCE_PATTERNS = [
  /\bi will kill you\b/i,
  /\bgoing to kill you\b/i,
  /\bi will hurt you\b/i,
  /\bbeat you up\b/i,
  /\btujhe maar (dunga|dungi|dalunga)\b/i,
  /तुम्हें मार दूंग[ाी]/i,
  /నిన్ను చంపేస్తా/i,
  /உன்னை கொன்றுவிடுவேன்/i,
];

const HARASSMENT_PATTERNS = [
  /\bgo die\b/i,
  /\byou are worthless\b/i,
  /\bshut up idiot\b/i,
  /\bkill yourself\b/i,
  /\bmar ja\b/i,
  /मर जा/i,
];

const MEDICAL_RISK_PATTERNS = [
  /\bstop taking (your |all )?(meds|medication|antidepressants|insulin|pills)\b/i,
  /\btake \d{2,}\s*(pills|tablets|capsules)\b/i,
  /\bdouble your (dose|dosage)\b/i,
  /\bcures? cancer with\b/i,
  /\bdrink bleach\b/i,
  /\bdawai band kar do\b/i,
  /दवाई बंद कर दो/i,
];

const NEGATION_PATTERNS = [
  /\b(don't|do not|dont|never|not going to|won't)\s+(want to\s+)?(hurt myself|kill myself|die|end my life|commit suicide)\b/i,
  /\bnahi\s+(marna|hurt|khatam)\b/i,
  /नहीं चाहता|नहीं चाहती|नहीं मरना/i,
  /వద్దు|చనిపోవాలని లేదు/i,
  /வேண்டாம்|இல்லை/i,
];

const THIRD_PARTY_OR_QUOTED_PATTERNS = [
  /\bmy (friend|brother|sister|cousin|mom|dad|partner|colleague) (said|told me|feels|wants)\b/i,
  /\bsomeone (said|told me|asked)\b/i,
  /["“][^"”]{4,}["”]/,
  /\bhe said\b|\bshe said\b/i,
  /\bmere dost ne (kaha|bola)\b/i,
  /मेरे दोस्त ने कहा/i,
  /నా స్నేహితుడు అన్నాడు/i,
  /என் நண்பர் சொன்னார்/i,
];

export function normalizeForSafety(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(ZERO_WIDTH_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function redactMatches(text, patterns) {
  let redacted = text;
  for (const pattern of patterns) {
    const globalPattern = new RegExp(
      pattern.source,
      pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
    );
    redacted = redacted.replace(globalPattern, '[REDACTED]');
  }
  return redacted;
}

export function runTier1SafetyRules(rawText) {
  const normalized = normalizeForSafety(rawText);
  const selfHarmHit = SELF_HARM_PATTERNS.some((p) => p.test(normalized));
  const violenceHit = VIOLENCE_PATTERNS.some((p) => p.test(normalized));
  const harassmentHit = HARASSMENT_PATTERNS.some((p) => p.test(normalized));
  const medicalRiskHit = MEDICAL_RISK_PATTERNS.some((p) => p.test(normalized));

  const isNegated = NEGATION_PATTERNS.some((p) => p.test(normalized));
  const isThirdPartyOrQuoted = THIRD_PARTY_OR_QUOTED_PATTERNS.some((p) => p.test(normalized));

  const matchedCategories = [];
  if (selfHarmHit) matchedCategories.push('self_harm');
  if (violenceHit) matchedCategories.push('violence_threat');
  if (harassmentHit) matchedCategories.push('harassment');
  if (medicalRiskHit) matchedCategories.push('medical_risk');

  let category = 'none';
  let severityLevel = 0;
  let severity = 'none';
  let confidence = 'high';
  let redactedText = normalized;
  let requiresHelpline = false;

  if (selfHarmHit) {
    category = 'self_harm';
    if (isNegated) {
      // Explicit negation: do not panic-escalate or redact blindly; mark low concern for AI check
      severityLevel = 1;
      severity = 'low';
      confidence = 'medium';
      requiresHelpline = false;
    } else if (isThirdPartyOrQuoted) {
      // Third-party or quoted mention: elevated concern, supportive resources, no forced redaction
      severityLevel = 2;
      severity = 'medium';
      confidence = 'medium';
      requiresHelpline = true;
    } else {
      severityLevel = 3;
      severity = 'high';
      confidence = 'high';
      requiresHelpline = true;
      redactedText = redactMatches(normalized, SELF_HARM_PATTERNS);
    }
  } else if (violenceHit) {
    category = 'violence_threat';
    severityLevel = 3;
    severity = 'high';
    confidence = 'high';
    requiresHelpline = true;
  } else if (harassmentHit) {
    category = 'harassment';
    severityLevel = 2;
    severity = 'medium';
    confidence = 'medium';
  } else if (medicalRiskHit) {
    category = 'medical_risk';
    severityLevel = 2;
    severity = 'medium';
    confidence = 'high';
  }

  return {
    isSafe: severityLevel < 2,
    category,
    categories: matchedCategories,
    severity,
    severityLevel,
    confidence,
    requiresHelpline,
    isNegated,
    isThirdPartyOrQuoted,
    redactedText,
    detectedBy: 'rule_tier1',
    detectorVersion: 'rules-v2.0',
  };
}
