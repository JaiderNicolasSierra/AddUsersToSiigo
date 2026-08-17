import { Injectable } from '@nestjs/common';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

export interface UnmatchedRow {
  affiliationId: number;
  documentNumber: string;
  fullName: string;
  reason: string;
}

@Injectable()
export class UnmatchedReportWriter {
  write(rows: UnmatchedRow[]): string | null {
    if (rows.length === 0) {
      return null;
    }

    const reportsDir = join(process.cwd(), 'reports');
    mkdirSync(reportsDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filePath = join(reportsDir, `no-encontrados-${timestamp}.csv`);

    const header = 'affiliation_id,document_number,full_name,motivo';
    const lines = rows.map(
      (r) =>
        `${r.affiliationId},"${r.documentNumber}","${r.fullName.replace(/"/g, '""')}","${r.reason}"`,
    );

    writeFileSync(filePath, [header, ...lines].join('\n'), 'utf-8');
    return filePath;
  }
}
