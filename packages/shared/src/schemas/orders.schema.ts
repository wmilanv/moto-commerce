import { z } from 'zod';

export const UuidParamSchema = z.string().uuid();

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export type LoginDto = z.infer<typeof LoginSchema>;

export const InitiateCheckoutSchema = z.object({
  addressId: z.string().uuid().optional(),
  orderType: z.enum(['DIRECT_PURCHASE', 'MOTORCYCLE_BOOKING', 'FINANCING_REQUEST']),
  shippingCarrier: z.string().trim().max(80).optional(),
  customerNotes: z.string().trim().max(500).optional(),
  customBookingAmount: z.number().positive().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50),
});

export type InitiateCheckoutInput = z.infer<typeof InitiateCheckoutSchema>;

export const WompiWebhookSchema = z.object({
  event: z.string().min(1),
  data: z.object({
    transaction: z.object({
      id: z.string().min(1),
      reference: z.string().min(1),
      status: z.string().min(1),
      payment_method_type: z.string().optional(),
      amount_in_cents: z.number().optional(),
    }),
  }),
  signature: z.object({
    checksum: z.string().min(1),
    properties: z.array(z.string().min(1)).min(1),
  }),
  timestamp: z.union([z.number(), z.string()]),
});

export type WompiWebhookDto = z.infer<typeof WompiWebhookSchema>;

export const BulkCompatibilityImportSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  rows: z
    .array(
      z.object({
        sku: z.string().trim().min(1).max(80),
        brandName: z.string().trim().min(1).max(80),
        modelName: z.string().trim().min(1).max(100),
        yearFrom: z.number().int().min(1970).max(2028),
        yearTo: z.number().int().min(1970).max(2030).optional(),
        technicalNote: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(500),
});

export type BulkCompatibilityImportDto = z.infer<typeof BulkCompatibilityImportSchema>;

export const GarageEntryCreateSchema = z.object({
  id: z.string().optional(),
  motorcycleModelId: z.string().trim().min(1).max(120),
  year: z.coerce.number().int().min(1970).max(2028),
  nickname: z.string().trim().max(80).optional(),
  isPrimary: z.boolean().optional(),
});

export type GarageEntryCreateDto = z.infer<typeof GarageEntryCreateSchema>;

export const GarageBulkSyncSchema = z.object({
  bikes: z.array(GarageEntryCreateSchema).min(1).max(20),
});

export type GarageBulkSyncDto = z.infer<typeof GarageBulkSyncSchema>;
