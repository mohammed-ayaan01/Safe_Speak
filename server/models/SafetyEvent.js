import mongoose from 'mongoose';

// Stores ONLY anonymized safety metadata (no PII, no message bodies, no transcripts, no audio).
const SafetyEventSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ['peer_chat', 'ai_companion', 'user_report'],
      required: true,
    },
    category: {
      type: String,
      enum: [
        'none',
        'emotional_distress',
        'self_harm',
        'harassment',
        'violence_threat',
        'medical_risk',
        'substance_misuse',
        'harmful_instructions',
        'spam',
        'other',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['none', 'low', 'medium', 'high'],
      required: true,
    },
    severityLevel: {
      type: Number,
      min: 0,
      max: 3,
      default: 0,
    },
    confidenceBand: {
      type: String,
      enum: ['low', 'medium', 'high', 'unknown'],
      default: 'unknown',
    },
    classificationStatus: {
      type: String,
      enum: ['classified', 'degraded_rules_only', 'user_report'],
      default: 'degraded_rules_only',
    },
    actionTaken: {
      type: String,
      enum: [
        'allow',
        'allow_with_support',
        'warn',
        'warn_and_support',
        'warn_medical_advice',
        'warn_harassment',
        'redact',
        'block',
        'escalate_helpline',
        'crisis_intervention',
        'room_terminated',
      ],
      required: true,
    },
    detectedBy: {
      type: String,
      enum: ['rule_tier1', 'ai_tier2', 'hybrid', 'user_report'],
      required: true,
    },
    detectorVersion: { type: String, required: true, default: 'rules-v2.0' },
    language: { type: String, default: 'unknown' },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

SafetyEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SafetyEventSchema.index({ category: 1, severity: 1, createdAt: -1 });

export const SafetyEvent =
  mongoose.models.SafetyEvent || mongoose.model('SafetyEvent', SafetyEventSchema);
