import { z } from 'zod';

const booleanQueryParam = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return value;
}, z.boolean());

export const CompatibilityFilterSchema = z.object({
  brandId: z.string().uuid().optional(),
  modelId: z.string().uuid().optional(),
  year: z.coerce.number().int().min(1970).max(2028).optional(),
  categoryId: z.string().uuid().optional(),
  partOrigin: z.enum(['OEM', 'AFTERMARKET', 'PERFORMANCE']).optional(),
  query: z.string().trim().max(120).optional(),
  inStockOnly: booleanQueryParam.default(true),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CompatibilityFilterDto = z.infer<typeof CompatibilityFilterSchema>;

export const BarcodeParamSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z0-9\-_.]+$/, 'Codigo de barras con caracteres no permitidos.');
