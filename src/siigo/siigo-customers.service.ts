import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { SiigoAuthService } from './siigo-auth.service';

interface SiigoCustomer {
  id: string;
  identification: string;
}

interface SiigoCustomersResponse {
  results: SiigoCustomer[];
}

export type FindCustomerResult =
  | { status: 'found'; siigoId: string }
  | { status: 'not_found' }
  | { status: 'ambiguous'; matches: number };

@Injectable()
export class SiigoCustomersService {
  private readonly logger = new Logger(SiigoCustomersService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly auth: SiigoAuthService,
  ) {}

  async findByDocumentNumber(documentNumber: string): Promise<FindCustomerResult> {
    const baseUrl = this.config.get<string>('SIIGO_BASE_URL');
    const partnerId = this.config.get<string>('SIIGO_PARTNER_ID');
    const token = await this.auth.getToken();

    const { data } = await axios.get<SiigoCustomersResponse>(
      `${baseUrl}/v1/customers`,
      {
        params: { identification: documentNumber },
        headers: {
          Authorization: `Bearer ${token}`,
          'Partner-Id': partnerId,
        },
      },
    );

    const results = data.results ?? [];
    if (results.length === 0) {
      return { status: 'not_found' };
    }
    if (results.length > 1) {
      this.logger.warn(
        `Documento ${documentNumber} tiene ${results.length} coincidencias en Siigo, se omite por ambigüedad`,
      );
      return { status: 'ambiguous', matches: results.length };
    }
    return { status: 'found', siigoId: results[0].id };
  }
}
