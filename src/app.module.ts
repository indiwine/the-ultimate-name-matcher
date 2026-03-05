import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { NameMatcherModule } from './name-matcher/name-matcher.module';
import { ConfigModule } from '@nestjs/config';
import { PrismaConnectorModule } from './prisma-connector/prisma-connector.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'client'),
    }),
    NameMatcherModule,
    ConfigModule.forRoot(),
    PrismaConnectorModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
