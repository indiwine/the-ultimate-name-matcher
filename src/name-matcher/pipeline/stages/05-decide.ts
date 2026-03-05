import { Injectable } from '@nestjs/common';
import { PipelineContext, Stage } from '../pipeline';

@Injectable()
export class DecideStage implements Stage {
  execute(ctx: PipelineContext) {
    const ranked = ctx.ranked ?? [];
    const tokens = ctx.query.tokens?.length ?? 0;
    const thresholds = ctx.config.thresholds;

    const baseThreshold =
      tokens >= 3
        ? thresholds.threePlus
        : tokens === 1
          ? thresholds.singleToken
          : thresholds.twoTokens;

    const top = ranked[0] ?? null;

    // route-specific threshold override (if provided)
    const routeThresholds = ctx.config.routeThresholds ?? {};
    const routeSpecific =
      (top && routeThresholds[top.blockRoute]) ?? undefined;

    const threshold = routeSpecific ?? baseThreshold;

    const accepted = Boolean(top && top.score >= threshold);

    ctx.result = {
      accepted,
      thresholdUsed: threshold,
      top,
      top5: ranked.slice(0, 5),
      totalCandidates: ranked.length,
    };
  }
}
