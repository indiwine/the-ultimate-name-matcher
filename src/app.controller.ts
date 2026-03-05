import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { PrismaService } from './prisma-connector/prisma.service';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as csv from 'csv-parser';

interface DatasetShape {
  id: number;
  name: string;
}

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('load-data')
  async loadData() {
    const count = await this.prisma.participant.count();
    if (count > 0) {
      return 'Data already loaded';
    }

    let resolve: (r: any) => void;
    const promise = new Promise<void>((res) => (resolve = res));

    const readStream = fs.createReadStream(
      path.join(__dirname, 'dataset', 'americans_by_descent.csv'),
    );

    readStream
      .pipe(csv())
      // eslint-disable-next-line @typescript-eslint/no-misused-promises
      .on('data', async (row: DatasetShape) => {
        // split name into first and last name and middle name if exists
        const parts = row.name.split(' ');
        const firstName = parts.shift() || '';
        const lastName = parts.pop() || firstName;
        const middleName = parts.join(' ') || null;
        console.log(firstName, middleName, lastName);
        await this.prisma.participant.create({
          data: {
            firstName,
            middleName,
            lastName,
          },
        });
      })
      .on('end', () => {
        resolve('END');
      });
    return promise;
  }
}
