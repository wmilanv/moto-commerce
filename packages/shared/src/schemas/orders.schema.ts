import { z } from 'zod';

export const UuidParamSchema = z.string().uuid();

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export type LoginDto = z.infer<typeof LoginSchema>;

export const RegisterSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30).optional(),
});

export type RegisterDto = z.infer<typeof RegisterSchema>;

export const AddressCreateSchema = z.object({
  label: z.string().trim().min(1).max(60),
  department: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  streetLine1: z.string().trim().min(4).max(160),
  streetLine2: z.string().trim().max(160).optional(),
  postalCode: z.string().trim().max(20).optional(),
  receiverName: z.string().trim().min(2).max(100),
  receiverPhone: z.string().trim().min(7).max(30),
  isDefault: z.boolean().optional(),
});

export type AddressCreateDto = z.infer<typeof AddressCreateSchema>;

export const OrderStatusEnum = z.enum([
  'PENDING_PAYMENT',
  'PARTIALLY_PAID',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'READY_FOR_PICKUP',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
]);

export const UpdateOrderStatusSchema = z.object({
  status: OrderStatusEnum,
  shippingCarrier: z.string().trim().max(80).optional(),
  trackingNumber: z.string().trim().max(100).optional(),
  internalNotes: z.string().trim().max(500).optional(),
});

export type UpdateOrderStatusDto = z.infer<typeof UpdateOrderStatusSchema>;

const SafeImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .regex(
    /^(\/[a-zA-Z0-9._\-\/]+|https:\/\/[^\s]+)$/,
    'La URL de imagen debe ser una ruta local o HTTPS valida.',
  );

export const CreateProductSchema = z.object({
  sku: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(4).max(2000),
  type: z.enum(['MOTORCYCLE', 'SPARE_PART', 'ACCESSORY']),
  condition: z.enum(['NEW', 'USED', 'REFURBISHED']).optional(),
  brandId: z.string().uuid(),
  categoryId: z.string().uuid(),
  price: z.coerce.number().positive(),
  compareAtPrice: z.coerce.number().positive().optional(),
  stock: z.coerce.number().int().min(0).default(0),
  oemCode: z.string().trim().max(80).optional(),
  partOrigin: z.enum(['OEM', 'AFTERMARKET', 'PERFORMANCE']).optional(),
  motoYear: z.coerce.number().int().min(1970).max(2028).optional(),
  mileage: z.coerce.number().int().min(0).max(500000).optional(),
  cityLocation: z.string().trim().max(80).optional(),
  minBookingAmount: z.coerce.number().positive().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imageUrl: SafeImageUrlSchema.optional(),
  technicalSpecs: z.record(z.string(), z.unknown()).optional(),
});

export type CreateProductDto = z.infer<typeof CreateProductSchema>;

export const UpdateProductSchema = CreateProductSchema.partial();

export type UpdateProductDto = z.infer<typeof UpdateProductSchema>;

export const UxMetricNameEnum = z.enum([
  'garage_filter_change',
  'zero_result_query',
  'empty_state_reset',
  'card_impression',
  'add_to_cart',
  'motorcycle_booking_start',
  'checkout_step_view',
  'checkout_step_dropoff',
  'mobile_ergonomics_audit',
]);

export const UxMetricIngestSchema = z.object({
  name: UxMetricNameEnum,
  path: z.string().trim().max(200).default('/'),
  timestamp: z.string().max(64).optional(),
  payload: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional(),
});

export type UxMetricIngestDto = z.infer<typeof UxMetricIngestSchema>;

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
