import { Module } from '@nestjs/common';
import { AffiliationsRepository } from '../affiliations/affiliations.repository';
import { SiigoModule } from '../siigo/siigo.module';
import { SyncCommand } from './sync.command';
import { UnmatchedReportWriter } from './unmatched-report.writer';

@Module({
  imports: [SiigoModule],
  providers: [SyncCommand, AffiliationsRepository, UnmatchedReportWriter],
  exports: [SyncCommand],
})
export class SyncModule {}
