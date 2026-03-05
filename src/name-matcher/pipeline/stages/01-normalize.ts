import { Injectable } from '@nestjs/common';
import { PipelineContext, Stage } from '../pipeline';

@Injectable()
export class NormalizeInputStage implements Stage {
  private normalize(s: string) {
    return s
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[.,-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  execute(ctx: PipelineContext) {
    const raw = ctx.query.rawInput ?? '';
    const normalized = this.normalize(raw);
    const tokens = normalized.split(' ').filter(Boolean);
    const qFirst = tokens[0] ?? '';
    const qLast = tokens.at(-1) ?? '';
    const qMiddle = tokens.length > 2 ? tokens.slice(1, -1).join(' ') : '';

    ctx.query.normalized = normalized;
    ctx.query.tokens = tokens;
    ctx.query.qFirst = qFirst;
    ctx.query.qMiddle = qMiddle;
    ctx.query.qLast = qLast;
  }
}
