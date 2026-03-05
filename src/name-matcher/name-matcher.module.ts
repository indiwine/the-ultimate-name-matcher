import { Module } from '@nestjs/common';
import { NormalizeInputStage } from './pipeline/stages/01-normalize';
import { FetchFromPgStage } from './pipeline/stages/02-fetch-from-pg';
import { FilterAndMapCandidatesStage } from './pipeline/stages/03-filter-and-map';
import { RankWithJaroWinklerStage } from './pipeline/stages/04-rank-jw';
import { DecideStage } from './pipeline/stages/05-decide';
import { MatchingPipelineService } from './pipeline/pipeline.service';
import { NameMatcherController } from './name-matcher.controller';

@Module({
  providers: [
    NormalizeInputStage,
    FetchFromPgStage,
    FilterAndMapCandidatesStage,
    RankWithJaroWinklerStage,
    DecideStage,
    MatchingPipelineService,
  ],
  controllers: [NameMatcherController],
})
export class NameMatcherModule {}
