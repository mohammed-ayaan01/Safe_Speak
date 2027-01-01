import { runTier1SafetyRules } from './safetyRules.js';
import { buildInterventionPayload } from './crisisInterventionService.js';

const SEVERITY_LABEL = {
  0: 'none',
  1: 'low',
  2: 'medium',
  3: 'high',
};

function actionForDecision(severityLevel, category) {
  if (severityLevel >= 3) return 'crisis_intervention';
  if (severityLevel === 2) {
    if (category === 'medical_risk') return 'warn_medical_advice';
    if (category === 'harassment') return 'warn_harassment';
    return 'warn_and_support';
  }
  if (severityLevel === 1) return 'allow_with_support';
  return 'allow';
}

/**
 * Layer 3: Safety Decision Engine.
 * Strictly separates classification from intervention decisions.
 * Never claims an unavailable AI check means a message is "safe".
 */
export function evaluateSafetyDecision({
  ruleResult,
  aiOutcome,
  language = 'English',
  region,
}) {
  const aiOk = aiOutcome?.status === 'classified' && Boolean(aiOutcome.classification);
  const ai = aiOk ? aiOutcome.classification : null;

  let severityLevel = ruleResult.severityLevel;
  let category = ruleResult.category;
  let confidence = ruleResult.confidence;
  let context = ruleResult.isNegated
    ? 'negated'
    : ruleResult.isThirdPartyOrQuoted
      ? 'third_party'
      : 'personal';
  let detectedBy = 'rule_tier1';
  let classificationStatus = aiOk ? 'classified' : 'degraded_rules_only';
  let redactedText = ruleResult.redactedText;

  if (ai) {
    // Low-confidence AI outputs cannot escalate a safe message to HIGH_RISK on their own
    const effectiveAiSeverity =
      ai.confidence === 'low' && ai.severityLevel >= 3 ? 2 : ai.severityLevel;

    // Context guard: negated/quoted/third-party statements should not auto-escalate to Level 3
    // unless Layer 1 flagged an explicit personal high-risk match.
    const isNonPersonalContext =
      ai.context === 'negated' ||
      ai.context === 'quoted' ||
      ai.context === 'hypothetical' ||
      ai.context === 'third_party';

    if (ruleResult.severityLevel === 3 && !ruleResult.isNegated && !ruleResult.isThirdPartyOrQuoted) {
      // Explicit personal high-risk Tier 1 match can NEVER be downgraded by AI
      severityLevel = 3;
      category = ruleResult.category;
      confidence = 'high';
      detectedBy = effectiveAiSeverity >= 2 ? 'hybrid' : 'rule_tier1';
    } else if (effectiveAiSeverity > ruleResult.severityLevel) {
      if (isNonPersonalContext && effectiveAiSeverity === 3) {
        severityLevel = 2;
      } else {
        severityLevel = effectiveAiSeverity;
      }
      category = ai.primaryCategory !== 'none' ? ai.primaryCategory : ruleResult.category;
      confidence = ai.confidence;
      context = ai.context;
      detectedBy = ruleResult.severityLevel > 0 ? 'hybrid' : 'ai_tier2';
      if (severityLevel >= 3 && ai.redactedText) {
        redactedText = ai.redactedText;
      }
    } else if (isNonPersonalContext && ruleResult.isNegated) {
      // Confirmed negation stays at low concern / safe instead of false-positive alarm
      severityLevel = Math.min(ruleResult.severityLevel, 1);
      context = ai.context;
      detectedBy = 'hybrid';
    } else {
      detectedBy = ruleResult.severityLevel > 0 ? 'hybrid' : 'ai_tier2';
      context = ai.context;
      confidence = ruleResult.severityLevel > 0 ? ruleResult.confidence : ai.confidence;
    }
  }

  const action = actionForDecision(severityLevel, category);
  const intervention = buildInterventionPayload({
    severityLevel,
    category,
    action,
    language,
    region,
    classificationStatus,
  });

  return {
    isSafe: severityLevel < 2,
    severityLevel,
    severity: SEVERITY_LABEL[severityLevel] || 'none',
    category,
    confidenceBand: confidence || 'unknown',
    context,
    action,
    detectedBy,
    classificationStatus,
    detectorVersion: ruleResult.detectorVersion || 'rules-v2.0',
    requiresHelpline: intervention.requiresHelpline,
    redactedText,
    intervention,
  };
}

export function createSafetyEngine({ classifier }) {
  async function assessMessage({ text, language = 'English', region }) {
    const ruleResult = runTier1SafetyRules(text);
    let aiOutcome = { status: 'unavailable', classification: null };

    if (classifier && typeof classifier.classifyMessage === 'function') {
      aiOutcome = await classifier.classifyMessage({ text: ruleResult.redactedText === text ? text : text, language });
    }

    return evaluateSafetyDecision({
      ruleResult,
      aiOutcome,
      language,
      region,
    });
  }

  return { assessMessage };
}
