import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { UpsService } from '../src/carriers/ups/service';
import { UpsAuthService } from '../src/carriers/ups/auth';
import { RateRequest } from '../src/domain/types';

// Mock Axios
vi.mock('axios', () => {
  return {
    default: {
      create: vi.fn(),
      isAxiosError: (payload: any) => !!payload?.isAxiosError,
    },
    isAxiosError: (payload: any) => !!payload?.isAxiosError,
  };

});

const mockedAxios = axios as unknown as { create: any };

describe('UPS Integration Service', () => {
  let upsService: UpsService;
  let mockHttpClient: any;

  const mockTokenResponse = {
    data: {
      access_token: 'mock_access_token',
      expires_in: 3600,
      status: 'approved'
    }
  };

  const mockRateResponse = {
    data: {
      RateResponse: {
        Response: {
          ResponseStatus: { Code: '1', Description: 'Success' }
        },
        RatedShipment: [
          {
            Service: { Code: '03', Description: 'Ground' },
            TotalCharges: { CurrencyCode: 'USD', MonetaryValue: '15.50' }
          },
          {
            Service: { Code: '01', Description: 'Next Day Air' },
            TotalCharges: { CurrencyCode: 'USD', MonetaryValue: '45.00' }
          }
        ]
      }
    }
  };

  const validRequest: RateRequest = {
    origin: {
      street1: '123 Main St',
      city: 'New York',
      state: 'NY',
      zip: '10001',
      country: 'US'
    },
    destination: {
      street1: '456 Oak Ave',
      city: 'Los Angeles',
      state: 'CA',
      zip: '90001',
      country: 'US'
    },
    packages: [{
      dimensions: { length: 10, width: 5, height: 5, unit: 'IN' },
      weight: { value: 5, unit: 'LBS' }
    }]
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Create a mock axios instance
    mockHttpClient = {
      post: vi.fn(),
      get: vi.fn(),
    };
    
    // Mock axios.create to return our mock instance
    mockedAxios.create = vi.fn(() => mockHttpClient);

    // Initialize service with explicit mock client
    const authService = new UpsAuthService(mockHttpClient);
    upsService = new UpsService(authService, mockHttpClient);
  });

  it('should authenticate and fetch rates successfully', async () => {
    // Setup Mocks
    mockHttpClient.post
      .mockResolvedValueOnce(mockTokenResponse) // 1. Auth Call
      .mockResolvedValueOnce(mockRateResponse); // 2. Rate Call

    // Execute
    const response = await upsService.getRates(validRequest);

    // Verify Auth
    expect(mockHttpClient.post).toHaveBeenNthCalledWith(1, 
      expect.stringContaining('/oauth/token'),
      expect.any(URLSearchParams),
      expect.objectContaining({
        headers: expect.objectContaining({ 'Authorization': expect.stringContaining('Basic') })
      })
    );

    // Verify Rate Request
    expect(mockHttpClient.post).toHaveBeenNthCalledWith(2,
      expect.stringContaining('/Shop'),
      expect.objectContaining({
        RateRequest: expect.any(Object)
      }),
      expect.objectContaining({
        headers: expect.objectContaining({ 
            'Authorization': 'Bearer mock_access_token' 
        })
      })
    );

    // Verify Normalized Response
    expect(response.quotes).toHaveLength(2);
    expect(response.quotes[0]).toEqual({
      carrier: 'UPS',
      serviceName: 'Ground',
      serviceCode: '03',
      totalPrice: 15.50,
      currency: 'USD'
    });
  });

  it('should reuse cached token', async () => {
    // 1st Call: Auth + Rate
    mockHttpClient.post
      .mockResolvedValueOnce(mockTokenResponse)
      .mockResolvedValueOnce(mockRateResponse);

    await upsService.getRates(validRequest);

    // 2nd Call: Rate only (Token reused)
    mockHttpClient.post.mockResolvedValueOnce(mockRateResponse);
    
    await upsService.getRates(validRequest);

    // Expect 3 total calls: Auth, Rate 1, Rate 2. (Not Auth, Rate 1, Auth, Rate 2)
    // Filter calls to token endpoint
    const authCalls = mockHttpClient.post.mock.calls.filter((call: any[]) => 
        call[0].includes('oauth/token')
    );
    expect(authCalls).toHaveLength(1);
  });

  it('should handle auth failure gracefully', async () => {
    const errorResponse = {
      isAxiosError: true,
      response: {
        status: 401,
        data: { message: 'Invalid Client Id' }
      }
    };
    mockHttpClient.post.mockRejectedValueOnce(errorResponse);

    await expect(upsService.getRates(validRequest)).rejects.toThrow('UPS Auth Failed');
  });

  it('should refresh token when expired', async () => {
    vi.clearAllMocks();
    
    // Call 1: Returns token that expires immediately (1 second)
    mockHttpClient.post
      .mockResolvedValueOnce({ data: { ...mockTokenResponse.data, access_token: 'token_1', expires_in: 1 } }) 
      .mockResolvedValueOnce(mockRateResponse);

    await upsService.getRates(validRequest);

    // Call 2: Should fetch NEW token
    mockHttpClient.post
      .mockResolvedValueOnce({ data: { ...mockTokenResponse.data, access_token: 'token_2', expires_in: 3600 } })
      .mockResolvedValueOnce(mockRateResponse);

    await upsService.getRates(validRequest);

    // Check that we called auth endpoint twice
    const authCalls = mockHttpClient.post.mock.calls.filter((call: any[]) => call[0].includes('oauth/token'));
    expect(authCalls).toHaveLength(2);
    
    // Check that the second rate request used the new token
    const rateCalls = mockHttpClient.post.mock.calls.filter((call: any[]) => call[0].includes('/Shop'));
    expect(rateCalls[1][2].headers.Authorization).toBe('Bearer token_2');
  });

  it('should handle 500 Server Error', async () => {
    mockHttpClient.post
      .mockResolvedValueOnce(mockTokenResponse)
      .mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 500, statusText: 'Internal Server Error', data: 'UPS is down' }
      });

    await expect(upsService.getRates(validRequest)).rejects.toThrow('UPS Network Error (500)');
  });

  it('should handle Network Timeout', async () => {
     mockHttpClient.post
      .mockResolvedValueOnce(mockTokenResponse)
      .mockRejectedValueOnce({
        isAxiosError: true,
        code: 'ECONNABORTED',
        message: 'timeout of 5000ms exceeded'
      });

    await expect(upsService.getRates(validRequest)).rejects.toThrow('timeout of 5000ms exceeded');
  });

  it('should handle malformed JSON response', async () => {
     mockHttpClient.post
      .mockResolvedValueOnce(mockTokenResponse)
      .mockResolvedValueOnce({ data: { "invalid": "json structure" } });

    await expect(upsService.getRates(validRequest)).rejects.toThrow(); 
  });
});