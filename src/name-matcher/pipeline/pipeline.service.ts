import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { PipelineContext, Stage } from './pipeline';
import { NormalizeInputStage } from './stages/01-normalize';
import { FetchFromPgStage } from './stages/02-fetch-from-pg';
import { FilterAndMapCandidatesStage } from './stages/03-filter-and-map';
import { RankWithJaroWinklerStage } from './stages/04-rank-jw';
import { DecideStage } from './stages/05-decide';
import { MatchConfig } from '../interfaces';

@Injectable()
export class MatchingPipelineService {
  constructor(private readonly moduleRef: ModuleRef) {}

  async run(
    rawInput: string,
    sessionId?: string,
    cfg?: Partial<MatchConfig>,
    extra?: {
      routesAllowed?: ('HARD_FULL' | 'HARD_LAST' | 'DM6_LAST' | 'TRIGRAM')[];
    },
  ) {
    const {
      pg: pgCfg,
      ranking: rankingCfg,
      thresholds: thresholdsCfg,
      ...restCfg
    } = cfg ?? {};
    const config: MatchConfig = {
      pg: { trigramThreshold: 0.28, candidateLimit: 300, ...(pgCfg ?? {}) },
      ranking: {
        weights: { last: 0.6, first: 0.3, middle: 0.05, full: 0.05 },
        bonusNickname: 0.03,
        bonusInitials: 0.02,
        penaltyWeakLast: 0.05,
        ...(rankingCfg ?? {}),
      },
      thresholds: {
        singleToken: 0.93,
        twoTokens: 0.9,
        threePlus: 0.91,
        ...(thresholdsCfg ?? {}),
      },
      routesAllowed: extra?.routesAllowed,
      ...(restCfg as Partial<MatchConfig>),
      routePrior: {
        HARD_FULL: 0.03,
        HARD_LAST: 0.01,
        DM6_LAST: 0.005,
        TRIGRAM: 0,
      },
      routeThresholds: { TRIGRAM: 0.92 }, // e.g., require a bit more if only TRIGRAM
    } as MatchConfig;

    const ctx: PipelineContext = {
      query: { rawInput, sessionId },
      config,
    };

    // Create stage instances via ModuleRef to leverage Nest DI
    const stages: Stage[] = [
      await this.moduleRef.create(NormalizeInputStage),
      await this.moduleRef.create(FetchFromPgStage),
      await this.moduleRef.create(FilterAndMapCandidatesStage),
      await this.moduleRef.create(RankWithJaroWinklerStage),
      await this.moduleRef.create(DecideStage),
    ];

    for (const stage of stages) {
      await stage.execute(ctx);
    }
    return ctx.result!;
  }
}
