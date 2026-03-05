import { Injectable } from '@nestjs/common';
import { PipelineContext, Stage } from '../pipeline';
import { BlockRoute, Candidate, PgCandidateRow } from '../../interfaces';

@Injectable()
export class FilterAndMapCandidatesStage implements Stage {
  constructor() {}

  execute(ctx: PipelineContext) {
    const allowed = ctx.config.routesAllowed;

    const rows = (ctx.pgRows ?? []).filter(
      (r: PgCandidateRow) =>
        r.blockRoute && (!allowed || allowed.includes(r.blockRoute)),
    );

    const candidates: Candidate[] = rows.map((r: PgCandidateRow) => ({
      personId: Number(r.id),
      normFullName: r.normalizedFullName,
      blockRoute: r.blockRoute as BlockRoute,
      preScore: r.preScore,
      normFirst: r.normalizedFirst,
      normMiddle: r.normalizedMiddle,
      normLast: r.normalizedLast,
    }));

    ctx.candidates = candidates;
  }
}
