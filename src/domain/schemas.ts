import { z } from 'zod';

// Address Schema
export const AddressSchema = z.object({
  companyName: z.string().optional(),
  name: z.string().optional(),
  street1: z.string().min(1, "Street address is required"),
  street2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(2, "State code is required").max(2),
  zip: z.string().min(5, "ZIP code is required"),
  country: z.string().min(2, "Country code is required").max(2),
});

// Package Dimensions & Weight
export const DimensionsSchema = z.object({
  length: z.number().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: z.enum(['IN', 'CM']),
});

export const WeightSchema = z.object({
  value: z.number().positive(),
  unit: z.enum(['LBS', 'KGS']),
});

// Package Schema
export const PackageSchema = z.object({
  dimensions: DimensionsSchema,
  weight: WeightSchema,
});

// Rate Request Schema (Normalized Input)
export const RateRequestSchema = z.object({
  origin: AddressSchema,
  destination: AddressSchema,
  packages: z.array(PackageSchema).min(1, "At least one package is required"),
  serviceLevel: z.string().optional(), // e.g., "ground", "next_day_air"
});

// Rate Quote Schema (Normalized Output)
export const RateQuoteSchema = z.object({
  carrier: z.string(),
  serviceName: z.string(),
  serviceCode: z.string(),
  totalPrice: z.number(),
  currency: z.string(),
  estimatedDeliveryDate: z.string().optional(),
});

export const RateResponseSchema = z.object({
  quotes: z.array(RateQuoteSchema),
});