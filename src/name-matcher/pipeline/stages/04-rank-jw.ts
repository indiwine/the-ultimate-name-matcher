import { Injectable } from '@nestjs/common';
import { PipelineContext, Stage } from '../pipeline';
import * as natural from 'natural';
import {
  Candidate,
  CandidateAssignment,
  RankedCandidate,
} from '../../interfaces';

const isInitial = (s: string) => s.length === 1;
const initialMatch = (a?: string, b?: string): boolean => {
  return !!a && !!b && a.charAt(0) === b.charAt(0);
};

@Injectable()
export class RankWithJaroWinklerStage implements Stage {
  rankCandidate(ctx: PipelineContext, candidate: Candidate): RankedCandidate {
    const query = ctx.query;
    const hasQueryMiddle = Boolean(query.qMiddle);
    const isCandidateWithMiddle = Boolean(candidate.normMiddle);

    const scoreNormalAssignment = this.scoreCandidate(ctx, candidate, 'NORMAL');

    let scoreSwappedAssignment: Pick<
      RankedCandidate,
      'score' | 'features'
    > | null = null;
    if (hasQueryMiddle && isCandidateWithMiddle) {
      const swappedCandidate: Candidate = {
        ...candidate,
        normFirst: candidate.normMiddle,
        normMiddle: candidate.normFirst,
      };
      scoreSwappedAssignment = this.scoreCandidate(
        ctx,
        swappedCandidate,
        'SWAP_FM',
      );
    }

    let chosenAssignment = scoreNormalAssignment;

    if (
      scoreSwappedAssignment &&
      scoreSwappedAssignment.score > chosenAssignment.score
    ) {
      chosenAssignment = scoreSwappedAssignment;
    }

    return {
      personId: candidate.personId,
      name: candidate.normFullName,
      blockRoute: candidate.blockRoute,
      preScore: candidate.preScore,
      ...chosenAssignment,
    };
  }

  scoreCandidate(
    ctx: PipelineContext,
    candidate: Candidate,
    assignment: CandidateAssignment,
  ): Pick<RankedCandidate, 'score' | 'features'> {
    const query = ctx.query;

    const weights = ctx.config.ranking.weights;

    // Determine if query has any tokens
    const hasQFirst = Boolean(query.qFirst);
    const hasQLast = Boolean(query.qLast);
    const hasQMiddle = Boolean(query.qMiddle);

    const isCandidateWithMiddle = Boolean(candidate.normMiddle);
    const bothWithMiddle = hasQMiddle && isCandidateWithMiddle;

    // Arrange weights for each token
    const wFirst = hasQFirst ? weights.first : 0;
    const wLast = hasQLast ? weights.last : 0;
    const wMiddle = bothWithMiddle ? weights.middle : 0;
    const wFull = weights.full; // keep full-name signal always, or make conditional if desired
    const wSum = wFirst + wLast + wMiddle + wFull || 1; // guard against 0

    // Calculate Jaro-Winkler distance for each token
    const jwLast = this.jw(query.qLast, candidate.normLast);
    const jwFirst = this.jw(query.qFirst, candidate.normFirst);
    const jwFull = this.jw(query.normalized, candidate.normFullName);

    // Middle name handling
    let jwMiddle = 0;
    if (bothWithMiddle) {
      const qMid = query.qMiddle!;
      const cMid = candidate.normMiddle;
      const base = this.jw(qMid, cMid);
      const hasInitials =
        (isInitial(qMid) || isInitial(cMid)) && initialMatch(qMid, cMid);
      // small boost towards 1 if initials match
      jwMiddle = hasInitials
        ? Math.max(base, Math.min(0.96, base + 0.08))
        : base;
    }

    // Calculate final score
    let score =
      (wLast * jwLast +
        wFirst * jwFirst +
        wMiddle * jwMiddle +
        wFull * jwFull) /
      wSum;

    // adjustments
    const initials = initialMatch(query.qFirst, candidate.normFirst);
    const nick = false; // reserved for future nickname integration
    const weakLast = (query.qLast?.length ?? 0) >= 3 && jwLast < 0.75;

    if (nick) {
      score += ctx.config.ranking.bonusNickname;
    }
    if (initials) {
      score += ctx.config.ranking.bonusInitials;
    }
    if (weakLast) {
      score -= ctx.config.ranking.penaltyWeakLast;
    }

    // route prior: additive bonus by route
    const prior = ctx.config.routePrior[candidate.blockRoute];
    score += prior;

    score = Math.max(0, Math.min(1, score));

    return {
      score,
      features: {
        jwLast,
        jwFirst,
        jwMiddle,
        jwFull,
        initialsMatch: initials,
        nicknameHit: nick,
        weakLastPenalty: weakLast,
        assignment,
      },
    };
  }

  execute(ctx: PipelineContext) {
    const candidates = ctx.candidates ?? [];

    const ranked: RankedCandidate[] = candidates
      .map((candidate: Candidate) => {
        return this.rankCandidate(ctx, candidate);
      })
      .sort((a: RankedCandidate, b: RankedCandidate) => b.score - a.score);

    ctx.ranked = ranked;
  }

  private jw(a?: string | null, b?: string | null): number {
    const aa = (a ?? '').trim();
    const bb = (b ?? '').trim();
    if (!aa || !bb) {
      return 0;
    }
    return natural.JaroWinklerDistance(aa, bb);
  }
}
