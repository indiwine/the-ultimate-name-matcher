import {
  Candidate,
  MatchConfig,
  MatchQuery,
  MatchResult,
  PgCandidateRow,
  RankedCandidate,
} from '../interfaces';

export interface PipelineContext {
  query: MatchQuery;
  config: MatchConfig;

  // IO between stages
  pgRows?: PgCandidateRow[]; // raw from PG
  candidates?: Candidate[]; // mapped PG rows (filtered by route, other filters)
  ranked?: RankedCandidate[]; // ranked in app
  result?: MatchResult; // final decision
}

export interface Stage {
  execute(ctx: PipelineContext): Promise<void> | void;
}
