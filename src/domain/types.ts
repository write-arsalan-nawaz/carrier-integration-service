import { z } from 'zod';
import { 
  AddressSchema, 
  PackageSchema, 
  RateRequestSchema, 
  RateResponseSchema,
  RateQuoteSchema 
} from './schemas';

export type Address = z.infer<typeof AddressSchema>;
export type Package = z.infer<typeof PackageSchema>;
export type RateRequest = z.infer<typeof RateRequestSchema>;
export type RateQuote = z.infer<typeof RateQuoteSchema>;
export type RateResponse = z.infer<typeof RateResponseSchema>;

export interface CarrierService {
  getRates(request: RateRequest): Promise<RateResponse>;
}