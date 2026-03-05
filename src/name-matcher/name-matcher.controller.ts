import { Body, Controller, Post } from '@nestjs/common';
import { MatchingPipelineService } from './pipeline/pipeline.service';
import { PrismaService } from '../prisma-connector/prisma.service';
import { randomUUID } from 'node:crypto';

interface OwnCandidate {
  firstName: string;
  middleName: string;
  lastName: string;
}

interface MatchInputDto {
  rawInput: string;
  candidates?: OwnCandidate[];
}

@Controller('name-matcher')
export class NameMatcherController {
  constructor(
    protected readonly nameMatcherService: MatchingPipelineService,
    protected readonly prisma: PrismaService,
  ) {}

  @Post('/match')
  async findMatch(@Body() input: MatchInputDto) {
    let sessionId: string | undefined;
    const { rawInput, candidates } = input;
    try {
      if (candidates?.length) {
        sessionId = randomUUID();
        await this.prisma.participant.createMany({
          data: candidates.map((c) => ({ ...c, sessionId })),
        });
      }

      const result = await this.nameMatcherService.run(rawInput, sessionId);
      return result;
    } finally {
      if (sessionId) {
        await this.prisma.participant.deleteMany({
          where: {
            sessionId,
          },
        });
      }
    }
  }
}
