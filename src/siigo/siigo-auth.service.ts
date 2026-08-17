import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

interface SiigoAuthResponse {
  access_token: string;
  expires_in: number; // seconds
}

@Injectable()
export class SiigoAuthService {
  private readonly logger = new Logger(SiigoAuthService.name);
  private cachedToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor(private readonly config: ConfigService) {}

  async getToken(): Promise<string> {
    const now = Date.now();
    if (this.cachedToken && now < this.tokenExpiresAt) {
      return this.cachedToken;
    }

    const baseUrl = this.config.get<string>('SIIGO_BASE_URL');
    const username = this.config.get<string>('SIIGO_USERNAME');
    const accessKey = this.config.get<string>('SIIGO_ACCESS_KEY');
    const partnerId = this.config.get<string>('SIIGO_PARTNER_ID');

    this.logger.log('Autenticando contra Siigo...');
    const { data } = await axios.post<SiigoAuthResponse>(
      `${baseUrl}/auth`,
      { username, access_key: accessKey },
      { headers: { 'Partner-Id': partnerId } },
    );

    this.cachedToken = data.access_token;
    // Refresca 60s antes de que expire de verdad
    this.tokenExpiresAt = now + (data.expires_in - 60) * 1000;
    return this.cachedToken;
  }
}
