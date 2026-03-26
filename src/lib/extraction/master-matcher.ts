import type { MasterMatchType } from '@/types';
import { levenshteinDistance, normalizedSimilarity } from './fuzzy-match';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface MatchCandidate {
  id: string;
  value: string;
  similarity: number;
}

export interface MatchResult {
  field_key: string;
  original_value: string;
  match_status: 'matched' | 'unmatched' | 'skipped';
  matched_record?: MatchCandidate;
  candidates?: MatchCandidate[];
}

const DEFAULT_SIMILARITY_THRESHOLD = 0.7;
const DEFAULT_LIMIT = 5;

/**
 * Match a value against a master dataset using the specified match type.
 */
export async function matchAgainstMaster(params: {
  value: string;
  fieldKey: string;
  datasetId: string;
  matchType: MasterMatchType;
  limit?: number;
  supabaseClient: SupabaseClient;
}): Promise<MatchResult> {
  const {
    value,
    fieldKey,
    datasetId,
    matchType,
    limit = DEFAULT_LIMIT,
    supabaseClient,
  } = params;

  if (!value || value.trim() === '') {
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'skipped',
    };
  }

  try {
    switch (matchType) {
      case 'exact':
        return await exactMatch(value, fieldKey, datasetId, supabaseClient);
      case 'prefix':
        return await patternMatch(
          value, fieldKey, datasetId, 'prefix', limit, supabaseClient
        );
      case 'suffix':
        return await patternMatch(
          value, fieldKey, datasetId, 'suffix', limit, supabaseClient
        );
      case 'partial':
        return await patternMatch(
          value, fieldKey, datasetId, 'partial', limit, supabaseClient
        );
      case 'fuzzy':
        return await fuzzyMatch(value, fieldKey, datasetId, limit, supabaseClient);
      default:
        return {
          field_key: fieldKey,
          original_value: value,
          match_status: 'skipped',
        };
    }
  } catch (error) {
    console.error(`[MasterMatcher] Error matching field ${fieldKey}:`, error);
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'skipped',
    };
  }
}

/**
 * Exact match: check value equality or inclusion in aliases.
 */
async function exactMatch(
  value: string,
  fieldKey: string,
  datasetId: string,
  supabaseClient: SupabaseClient
): Promise<MatchResult> {
  // First try exact value match
  const { data: exactRecords } = await supabaseClient
    .from('master_records')
    .select('id, value, aliases')
    .eq('dataset_id', datasetId)
    .eq('value', value)
    .limit(1);

  if (exactRecords && exactRecords.length > 0) {
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'matched',
      matched_record: {
        id: exactRecords[0].id,
        value: exactRecords[0].value,
        similarity: 1.0,
      },
    };
  }

  // Check aliases - fetch all records and check aliases array
  const { data: allRecords } = await supabaseClient
    .from('master_records')
    .select('id, value, aliases')
    .eq('dataset_id', datasetId);

  if (allRecords) {
    for (const record of allRecords) {
      if (
        record.aliases &&
        Array.isArray(record.aliases) &&
        record.aliases.includes(value)
      ) {
        return {
          field_key: fieldKey,
          original_value: value,
          match_status: 'matched',
          matched_record: {
            id: record.id,
            value: record.value,
            similarity: 1.0,
          },
        };
      }
    }
  }

  return {
    field_key: fieldKey,
    original_value: value,
    match_status: 'unmatched',
  };
}

/**
 * Pattern match: prefix, suffix, or partial using ILIKE.
 */
async function patternMatch(
  value: string,
  fieldKey: string,
  datasetId: string,
  patternType: 'prefix' | 'suffix' | 'partial',
  limit: number,
  supabaseClient: SupabaseClient
): Promise<MatchResult> {
  let pattern: string;
  switch (patternType) {
    case 'prefix':
      pattern = `${value}%`;
      break;
    case 'suffix':
      pattern = `%${value}`;
      break;
    case 'partial':
      pattern = `%${value}%`;
      break;
  }

  const { data: records } = await supabaseClient
    .from('master_records')
    .select('id, value')
    .eq('dataset_id', datasetId)
    .ilike('value', pattern)
    .limit(limit);

  if (!records || records.length === 0) {
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'unmatched',
    };
  }

  // Calculate similarity for each candidate
  const candidates: MatchCandidate[] = records.map((r) => ({
    id: r.id,
    value: r.value,
    similarity: normalizedSimilarity(value, r.value),
  }));

  candidates.sort((a, b) => b.similarity - a.similarity);

  return {
    field_key: fieldKey,
    original_value: value,
    match_status: 'matched',
    matched_record: candidates[0],
    candidates,
  };
}

/**
 * Fuzzy match: fetch all records and calculate Levenshtein distance.
 */
async function fuzzyMatch(
  value: string,
  fieldKey: string,
  datasetId: string,
  limit: number,
  supabaseClient: SupabaseClient
): Promise<MatchResult> {
  // Fetch all master records for the dataset
  const { data: records } = await supabaseClient
    .from('master_records')
    .select('id, value')
    .eq('dataset_id', datasetId);

  if (!records || records.length === 0) {
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'unmatched',
    };
  }

  // Calculate similarity for each record
  const candidates: MatchCandidate[] = records.map((r) => {
    const sim = normalizedSimilarity(value, r.value);
    return { id: r.id, value: r.value, similarity: sim };
  });

  // Sort by similarity descending
  candidates.sort((a, b) => b.similarity - a.similarity);

  // Keep top N candidates
  const topCandidates = candidates.slice(0, limit);

  // Check if the best match exceeds threshold
  if (
    topCandidates.length > 0 &&
    topCandidates[0].similarity >= DEFAULT_SIMILARITY_THRESHOLD
  ) {
    return {
      field_key: fieldKey,
      original_value: value,
      match_status: 'matched',
      matched_record: topCandidates[0],
      candidates: topCandidates,
    };
  }

  return {
    field_key: fieldKey,
    original_value: value,
    match_status: 'unmatched',
    candidates: topCandidates,
  };
}

// Re-export levenshteinDistance for direct use
export { levenshteinDistance };
