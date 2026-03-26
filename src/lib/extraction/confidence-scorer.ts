/**
 * Composite confidence scorer.
 *
 * Combines three signals into a single confidence score:
 * - VLM self-reported confidence (weight: 0.6)
 * - Validation result (weight: 0.2)
 * - Master matching result (weight: 0.2)
 */

import type { ValidationResult } from './validator';
import type { MatchResult } from './master-matcher';

export interface CompositeScoreInput {
  /** VLM self-reported confidence (0.0 - 1.0) */
  vlmConfidence: number;
  /** Validation result for the field */
  validation: ValidationResult;
  /** Master match result (null if matching is not enabled) */
  masterMatch: MatchResult | null;
  /** Whether master matching is enabled for this field */
  masterMatchingEnabled: boolean;
}

export interface CompositeScoreResult {
  /** Final composite score (0.0 - 1.0) */
  score: number;
  /** Breakdown of individual scores */
  breakdown: {
    vlm: number;
    validation: number;
    masterMatch: number;
  };
  /** Whether this field needs manual review */
  needsReview: boolean;
}

/** Default weights for composite scoring */
const WEIGHTS = {
  vlm: 0.6,
  validation: 0.2,
  masterMatch: 0.2,
} as const;

/**
 * Convert a validation result to a score.
 * Passed = 1.0, failed = 0.3
 */
export function validationToScore(validation: ValidationResult): number {
  return validation.isValid ? 1.0 : 0.3;
}

/**
 * Convert a master match result to a score.
 * - Matching OFF: 1.0 (neutral)
 * - Exact match: 1.0
 * - Has candidates (partial match): 0.6
 * - No match: 0.2
 */
export function masterMatchToScore(
  masterMatch: MatchResult | null,
  masterMatchingEnabled: boolean
): number {
  if (!masterMatchingEnabled) return 1.0; // Neutral when not enabled
  if (!masterMatch) return 1.0; // Neutral when no result

  switch (masterMatch.match_status) {
    case 'matched':
      return 1.0;
    case 'unmatched':
      // If there are candidates, it's a partial situation
      if (masterMatch.candidates && masterMatch.candidates.length > 0) {
        return 0.6;
      }
      return 0.2;
    case 'skipped':
      return 1.0; // Neutral
    default:
      return 1.0;
  }
}

/**
 * Calculate composite confidence score for a single field.
 */
export function calculateCompositeScore(input: CompositeScoreInput): CompositeScoreResult {
  const vlmScore = Math.max(0, Math.min(1, input.vlmConfidence));
  const valScore = validationToScore(input.validation);
  const matchScore = masterMatchToScore(input.masterMatch, input.masterMatchingEnabled);

  const composite =
    vlmScore * WEIGHTS.vlm +
    valScore * WEIGHTS.validation +
    matchScore * WEIGHTS.masterMatch;

  // Clamp to [0, 1]
  const score = Math.max(0, Math.min(1, composite));

  return {
    score,
    breakdown: {
      vlm: vlmScore,
      validation: valScore,
      masterMatch: matchScore,
    },
    needsReview: false, // Set by caller based on threshold
  };
}

/**
 * Calculate composite scores for all fields and flag those needing review.
 */
export function calculateAllCompositeScores(
  fields: Array<{
    field_key: string;
    vlmConfidence: number;
    validation: ValidationResult;
    masterMatch: MatchResult | null;
    masterMatchingEnabled: boolean;
  }>,
  reviewThreshold: number
): Record<string, CompositeScoreResult> {
  const results: Record<string, CompositeScoreResult> = {};

  for (const field of fields) {
    const result = calculateCompositeScore({
      vlmConfidence: field.vlmConfidence,
      validation: field.validation,
      masterMatch: field.masterMatch,
      masterMatchingEnabled: field.masterMatchingEnabled,
    });

    result.needsReview = result.score < reviewThreshold;
    results[field.field_key] = result;
  }

  return results;
}
