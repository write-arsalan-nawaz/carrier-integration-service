import axios, { AxiosInstance } from 'axios';
import { CarrierService, RateRequest, RateResponse, RateQuote } from '../../domain/types';
import { UpsAuthService } from './auth';
import { AppConfig } from '../../common/config';
import { UpsRateRequest, UpsRateResponse, UpsRatedShipment } from './types';
import { IntegrationError, AppError, ErrorCode } from '../../domain/errors';

export class UpsService implements CarrierService {
  private readonly baseUrl = 'https://wwwcie.ups.com/api/rating/v1';
  private authService: UpsAuthService;
  private httpClient: AxiosInstance;

  constructor(authService?: UpsAuthService, httpClient?: AxiosInstance) {
    this.httpClient = httpClient || axios.create();
    this.authService = authService || new UpsAuthService(this.httpClient);
  }

  async getRates(request: RateRequest): Promise<RateResponse> {
    try {
      // 1. Get Auth Token
      const token = await this.authService.getAccessToken();

      // 2. Map Domain Request -> UPS Request
      const upsRequest = this.mapToUpsRequest(request);

      // 3. Call UPS API
      // Note: In a real app, we would hit the actual URL.
      // For this assessment, we are stubbing the network layer in tests.
      // However, the code here is written as if it hits the real endpoint.
      const response = await this.httpClient.post<UpsRateResponse>(
        `${this.baseUrl}/Shop`,
        upsRequest,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'transId': crypto.randomUUID(),
            'transactionSrc': 'cybership-takehome',
          },
        }
      );

      // 4. Handle UPS API Errors (200 OK but with error body)
      if (response.data.RateResponse.Response.ResponseStatus.Code !== '1') {
         // UPS often returns 200 even for logic errors
         const error = response.data.RateResponse.Response.Error?.[0];
         throw new IntegrationError(`UPS API Error: ${error?.Description || 'Unknown error'}`);
      }

      // 5. Map UPS Response -> Domain Response
      return this.mapToDomainResponse(response.data);

    } catch (error: any) {
      // Handle known AppErrors (like Auth failures)
      if (error instanceof AppError) throw error;

      // Handle Axios errors
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const data = error.response?.data;
        const msg = data?.response?.errors?.[0]?.message || error.message;
        
        throw new IntegrationError(`UPS Network Error (${status}): ${msg}`, data);
      }

      throw new AppError(ErrorCode.INTERNAL_ERROR, 'Unexpected error in UPS Service', error);
    }
  }

  private mapToUpsRequest(request: RateRequest): UpsRateRequest {
    const { origin, destination, packages } = request;

    // Helper to map address
    const mapAddress = (addr: typeof origin) => ({
      Name: addr.name || addr.companyName || 'Sender',
      Address: {
        AddressLine: [addr.street1, addr.street2 || ''].filter(Boolean),
        City: addr.city,
        StateProvinceCode: addr.state,
        PostalCode: addr.zip,
        CountryCode: addr.country,
      },
    });

    return {
      RateRequest: {
        Request: {
          RequestOption: 'Shop', // "Shop" requests rates for all available services
        },
        Shipment: {
          Shipper: { ...mapAddress(origin), Name: 'Shipper' }, // UPS requires Shipper
          ShipFrom: mapAddress(origin),
          ShipTo: mapAddress(destination),
          Package: packages.map((pkg) => ({
            Packaging: { Code: '02' }, // 02 = Customer Supplied Package
            Dimensions: {
              UnitOfMeasurement: { Code: pkg.dimensions.unit },
              Length: pkg.dimensions.length.toString(),
              Width: pkg.dimensions.width.toString(),
              Height: pkg.dimensions.height.toString(),
            },
            PackageWeight: {
              UnitOfMeasurement: { Code: pkg.weight.unit },
              Weight: pkg.weight.value.toString(),
            },
          })),
        },
      },
    };
  }

  private mapToDomainResponse(upsResponse: UpsRateResponse): RateResponse {
    const ratedShipments = upsResponse.RateResponse.RatedShipment;
    
    // UPS can return a single object or an array
    const shipments = Array.isArray(ratedShipments) ? ratedShipments : [ratedShipments];

    const quotes: RateQuote[] = shipments.map((shipment: UpsRatedShipment) => ({
      carrier: 'UPS',
      serviceName: this.getServiceName(shipment.Service.Code),
      serviceCode: shipment.Service.Code,
      totalPrice: parseFloat(shipment.TotalCharges.MonetaryValue),
      currency: shipment.TotalCharges.CurrencyCode,
    }));

    return { quotes };
  }

  private getServiceName(code: string): string {
    const serviceMap: Record<string, string> = {
      '03': 'Ground',
      '01': 'Next Day Air',
      '02': '2nd Day Air',
      '12': '3 Day Select',
    };
    return serviceMap[code] || `Service ${code}`;
  }
}