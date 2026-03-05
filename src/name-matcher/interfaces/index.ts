// enums.ts
export type BlockRoute = 'HARD_FULL' | 'HARD_LAST' | 'DM6_LAST' | 'TRIGRAM';

export type CandidateAssignment = 'NORMAL' | 'SWAP_FM';

// core domain
export interface Participant {
  id: number;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;

  // convenience (can be selected from a view or computed in PG)
  fullName: string; // normalized full
  altOrder?: string; // normalized last-first
  normFirst?: string | null; // normalized tokens (optional if you don't select them)
  normMiddle?: string | null;
  normLast?: string | null;

  // PG-derived phonetics (UTF-8 safe)
  dm6Last?: string[]; // Daitch–Mokotoff codes for last name
}

// query/input side
export interface MatchQuery {
  rawInput: string;
  sessionId?: string;
  normalized?: string; // set by Normalize stage
  tokens?: string[]; // set by Normalize stage
  qFirst?: string; // first token
  qMiddle?: string; // middle tokens joined
  qLast?: string; // last token
  qDm6Last?: string[]; // D-M codes for qLast (computed in PG or TS)
}

// configuration
export interface MatchConfig {
  pg: {
    trigramThreshold: number; // e.g. 0.28
    candidateLimit: number; // e.g. 300
  };
  ranking: {
    weights: { last: number; first: number; middle: number; full: number }; // e.g. 0.6/0.3/0.05/0.05
    bonusNickname: number; // +0.03
    bonusInitials: number; // +0.02
    penaltyWeakLast: number; // -0.05 if jwLast < 0.75
  };
  thresholds: {
    singleToken: number; // 0.93
    twoTokens: number; // 0.90
    threePlus: number; // 0.91
  };
  routesAllowed?: BlockRoute[]; // optional: restrict routes at runtime
  routePrior: Record<BlockRoute, number>; // small bonuses
  routeThresholds: Partial<Record<BlockRoute, number>>; // optional overrides
}

// candidates coming back from PG (matching only)
export interface PgCandidateRow {
  id: number; // bigint mapped to number
  firstName: string;
  middleName: string | null;
  lastName: string | null;
  normalizedFullName: string;
  normalizedLast: string;
  normalizedFirst: string;
  normalizedMiddle: string;
  similarityFull: number; // similarity(full_name, qnorm)
  similarityAlt: number; // similarity(alt_order, qnorm)
  blockRoute: BlockRoute | null;
  preScore: number; // GREATEST(s_full, s_alt)
}

// app-level candidate (after mapping PG row)
export interface Candidate {
  personId: number;
  normFullName: string;
  blockRoute: BlockRoute;
  preScore: number;

  // normalized tokens from PG (for JW)
  normFirst: string;
  normMiddle: string;
  normLast: string;
}

// per-candidate ranking features
export interface CandidateFeatures {
  jwLast: number;
  jwFirst: number;
  jwMiddle: number;
  jwFull: number;
  initialsMatch: boolean;
  nicknameHit: boolean;
  weakLastPenalty: boolean;
  assignment: CandidateAssignment;
}

// ranked result
export interface RankedCandidate {
  personId: number;
  name: string;
  blockRoute: BlockRoute;
  preScore: number;
  features: CandidateFeatures;
  score: number; // final composite 0..1
}

// decision output
export interface MatchResult {
  accepted: boolean;
  thresholdUsed: number;
  top: RankedCandidate | null;
  top5: RankedCandidate[];
  totalCandidates: number;
}
