import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../database/database.module';

export interface PendingAffiliation {
  affiliationId: number;
  clientId: number;
  documentType: string;
  documentNumber: string;
  fullName: string;
}

@Injectable()
export class AffiliationsRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async findPendingAffiliations(): Promise<PendingAffiliation[]> {
    const { rows } = await this.pool.query(
      `SELECT
         a.id AS "affiliationId",
         c.id AS "clientId",
         c.document_type AS "documentType",
         c.document_number AS "documentNumber",
         COALESCE(c.full_name, TRIM(CONCAT(c.first_name, ' ', c.last_name))) AS "fullName"
       FROM affiliations a
       JOIN clients c ON c.id = a.client_id
       WHERE a.siigo_sync_status IN ('PENDING', 'FAILED')`,
    );
    return rows;
  }

  async markAsSuccess(affiliationId: number, siigoId: string): Promise<void> {
    await this.pool.query(
      `UPDATE affiliations
       SET siigo_id = $1, siigo_sync_status = 'SUCCESS', siigo_sync_error = NULL, updated_at = NOW()
       WHERE id = $2`,
      [siigoId, affiliationId],
    );
  }

  async markAsError(affiliationId: number, errorMessage: string): Promise<void> {
    await this.pool.query(
      `UPDATE affiliations
       SET siigo_sync_status = 'FAILED', siigo_sync_error = $1, updated_at = NOW()
       WHERE id = $2`,
      [errorMessage, affiliationId],
    );
  }
}
