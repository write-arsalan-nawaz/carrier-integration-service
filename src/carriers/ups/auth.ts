import axios, { AxiosInstance } from 'axios';
import { AppConfig } from '../../common/config';
import { AppError, ErrorCode, IntegrationError } from '../../domain/errors';

interface TokenResponse {
  access_token: string;
  expires_in: number;
  status: string;
}

export class UpsAuthService {
  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;
  private readonly bufferSeconds = 300; // Refresh 5 minutes before expiry
  private httpClient: AxiosInstance;

  constructor(httpClient?: AxiosInstance) {
    this.httpClient = httpClient || axios.create();
  }

  //Retrieves a valid access token, refreshing it if necessary.
  async getAccessToken(): Promise<string> {
    if (this.isTokenValid()) {
      return this.accessToken!;
    }

    return await this.refreshAccessToken();
  }

  private isTokenValid(): boolean {
    if (!this.accessToken) return false;
    const now = Math.floor(Date.now() / 1000);
    return now < (this.tokenExpiresAt - this.bufferSeconds);
  }

  private async refreshAccessToken(): Promise<string> {
    try {
      // Stubbing the url but in a real scenario this would be the live endpoint
      const tokenUrl = 'https://wwwcie.ups.com/security/v1/oauth/token';
      
      const payload = new URLSearchParams({
        grant_type: 'client_credentials',
      });

      const authHeader = Buffer.from(
        `${AppConfig.UPS_CLIENT_ID}:${AppConfig.UPS_CLIENT_SECRET}`
      ).toString('base64');

      const response = await this.httpClient.post<TokenResponse>(tokenUrl, payload, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${authHeader}`,
        },
      });

      const { access_token, expires_in } = response.data;
      
      this.accessToken = access_token;
      // Calculate absolute expiration time
      this.tokenExpiresAt = Math.floor(Date.now() / 1000) + Number(expires_in);

      return this.accessToken;
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status || 500;
        const msg = error.response?.data?.message || error.message;
        
        if (status === 401 || status === 403) {
           throw new AppError(ErrorCode.AUTH_ERROR, `UPS Auth Failed: ${msg}`, error.response?.data, status);
        }
      }
      throw new IntegrationError('Failed to obtain UPS access token', error);
    }
  }
}