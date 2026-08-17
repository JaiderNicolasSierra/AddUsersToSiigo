import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { AffiliationsRepository } from '../affiliations/affiliations.repository';
import { SiigoCustomersService } from '../siigo/siigo-customers.service';
import { UnmatchedReportWriter, UnmatchedRow } from './unmatched-report.writer';

const DELAY_BETWEEN_REQUESTS_MS = 250;
const MAX_RETRIES = 3;
const RETRYABLE_STATUS_CODES = new Set([429, 503]);

@Injectable()
export class SyncCommand {
  private readonly logger = new Logger(SyncCommand.name);

  constructor(
    private readonly affiliationsRepository: AffiliationsRepository,
    private readonly siigoCustomers: SiigoCustomersService,
    private readonly reportWriter: UnmatchedReportWriter,
  ) {}

  async run(): Promise<void> {
    const pending = await this.affiliationsRepository.findPendingAffiliations();
    this.logger.log(`Afiliaciones pendientes por sincronizar: ${pending.length}`);

    let successCount = 0;
    let errorCount = 0;
    const unmatched: UnmatchedRow[] = [];

    for (const affiliation of pending) {
      let result: Awaited<ReturnType<SiigoCustomersService['findByDocumentNumber']>> | null = null;

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          result = await this.siigoCustomers.findByDocumentNumber(
            affiliation.documentNumber,
          );
          break;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const statusCode = this.getStatusCode(error);

          if (this.isRetryableError(error) && attempt < MAX_RETRIES) {
            this.logger.warn(
              `Error recuperable en afiliación ${affiliation.affiliationId} (${message}). Reintentando ${attempt}/${MAX_RETRIES}...`,
            );
            await this.sleep(DELAY_BETWEEN_REQUESTS_MS * attempt);
            continue;
          }

          errorCount++;
          this.logger.error(
            `Error procesando afiliación ${affiliation.affiliationId}: ${message}`,
          );
          await this.affiliationsRepository.markAsError(affiliation.affiliationId, message);
          unmatched.push({
            affiliationId: affiliation.affiliationId,
            documentNumber: affiliation.documentNumber,
            fullName: affiliation.fullName,
            reason: `error: ${message}`,
          });
          break;
        }
      }

      if (result) {
        if (result.status === 'found') {
          await this.affiliationsRepository.markAsSuccess(
            affiliation.affiliationId,
            result.siigoId,
          );
          successCount++;
          this.logger.log(
            `OK afiliación ${affiliation.affiliationId} (${affiliation.documentNumber}) -> siigo_id=${result.siigoId}`,
          );
        } else {
          const reason =
            result.status === 'ambiguous'
              ? `ambiguo (${result.matches} coincidencias en Siigo)`
              : 'no encontrado en Siigo';
          await this.affiliationsRepository.markAsError(affiliation.affiliationId, reason);
          unmatched.push({
            affiliationId: affiliation.affiliationId,
            documentNumber: affiliation.documentNumber,
            fullName: affiliation.fullName,
            reason,
          });
        }
      }

      await this.sleep(DELAY_BETWEEN_REQUESTS_MS);
    }

    const reportPath = this.reportWriter.write(unmatched);

    this.logger.log('--- Resumen de sincronización ---');
    this.logger.log(`Total procesadas: ${pending.length}`);
    this.logger.log(`Exitosas: ${successCount}`);
    this.logger.log(`No encontradas / ambiguas: ${unmatched.length - errorCount}`);
    this.logger.log(`Errores: ${errorCount}`);
    if (reportPath) {
      this.logger.log(`Reporte de no encontrados: ${reportPath}`);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private isRetryableError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error);
    const statusCode = this.getStatusCode(error);

    return (
      (typeof statusCode === 'number' && RETRYABLE_STATUS_CODES.has(statusCode)) ||
      message.includes('status code 429') ||
      message.includes('status code 503')
    );
  }

  private getStatusCode(error: unknown): number | undefined {
    if (axios.isAxiosError(error)) {
      return error.response?.status;
    }

    if (typeof error === 'object' && error !== null && 'response' in error) {
      const response = (error as { response?: { status?: number } }).response;
      return response?.status;
    }

    return undefined;
  }
}
