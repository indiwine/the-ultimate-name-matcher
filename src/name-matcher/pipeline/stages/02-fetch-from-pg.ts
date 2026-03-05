import { Injectable } from '@nestjs/common';
import { PipelineContext, Stage } from '../pipeline';
import { PrismaService } from '../../../prisma-connector/prisma.service';
import { PgCandidateRow } from '../../interfaces';

@Injectable()
export class FetchFromPgStage implements Stage {
  constructor(private readonly prisma: PrismaService) {}

  async execute(ctx: PipelineContext) {
    const { normalized = '', qLast = '', sessionId } = ctx.query;
    const trig = ctx.config.pg.trigramThreshold;
    const limit = ctx.config.pg.candidateLimit;

    const rows = await this.prisma.$queryRawUnsafe<PgCandidateRow[]>(
      `
      WITH features AS (
        SELECT * FROM origin_people_match_features(origin_normalize_name($1::text), 
                                                   origin_normalize_name($2::text),
                                                   daitch_mokotoff($2::text), 
                                                   $3::double precision)
      )
      SELECT *
      FROM features
      WHERE "blockRoute" IS NOT NULL
        AND (
        $5::text IS NULL AND "sessionId" IS NULL
          OR $5::text IS NOT NULL AND "sessionId" = $5::text
        )
      ORDER BY "preScore" DESC
      LIMIT $4
      `,
      normalized,
      qLast,
      trig,
      limit,
      sessionId ?? null,
    );

    ctx.pgRows = rows;
  }
}
