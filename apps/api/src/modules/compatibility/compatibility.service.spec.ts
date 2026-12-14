import { Test, TestingModule } from '@nestjs/testing';
import { ProductType } from '@prisma/client';
import { CompatibilityService } from './compatibility.service';
import { PrismaService } from '../../common/prisma.service';

describe('CompatibilityService', () => {
  let service: CompatibilityService;
  let prisma: {
    product: { findMany: jest.Mock; count: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CompatibilityService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<CompatibilityService>(CompatibilityService);
  });

  it('debe filtrar repuestos compatibles para modelo y anio especifico dentro del rango', async () => {
    const modelId = '11111111-1111-1111-1111-111111111111';

    await service.searchCompatibleParts({
      modelId,
      year: 2021,
      inStockOnly: true,
      page: 1,
      limit: 20,
    });

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isActive: true,
          type: { in: [ProductType.SPARE_PART, ProductType.ACCESSORY] },
          stock: { gt: 0 },
          compatibilities: {
            some: {
              AND: expect.arrayContaining([
                { motorcycleModelId: modelId },
                {
                  yearFrom: { lte: 2021 },
                  OR: [{ yearTo: null }, { yearTo: { gte: 2021 } }],
                },
              ]),
            },
          },
        }),
      }),
    );
  });
});
