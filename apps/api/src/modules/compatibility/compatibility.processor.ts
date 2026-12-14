import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../../common/prisma.service';

export interface ImportCompatibilityJob {
  batchId: string;
  rows: Array<{
    sku: string;
    brandName: string;
    modelName: string;
    yearFrom: number;
    yearTo?: number;
    technicalNote?: string;
  }>;
}

@Processor('compatibility-import', { concurrency: 2 })
export class CompatibilityProcessor extends WorkerHost {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<ImportCompatibilityJob>) {
    const { batchId, rows } = job.data;
    let successRows = 0;
    let failedRows = 0;
    const errorLog: Array<{ row: number; reason: string }> = [];

    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      try {
        await this.prisma.$transaction(async (tx) => {
          const product = await tx.product.findUnique({
            where: { sku: row.sku },
            select: { id: true },
          });

          if (!product) {
            throw new Error(`SKU ${row.sku} no encontrado en catalogo.`);
          }

          const motoModel = await tx.motorcycleModel.findFirst({
            where: {
              name: { equals: row.modelName, mode: 'insensitive' },
              brand: { name: { equals: row.brandName, mode: 'insensitive' } },
            },
            select: { id: true },
          });

          if (!motoModel) {
            throw new Error(`Modelo ${row.modelName} (Marca ${row.brandName}) inexistente.`);
          }

          // yearTo es nullable: Prisma no permite null en un where unique compuesto,
          // así que se hace find + update/create (también evita duplicados con NULL).
          const existing = await tx.partCompatibility.findFirst({
            where: {
              productId: product.id,
              motorcycleModelId: motoModel.id,
              yearFrom: row.yearFrom,
              yearTo: row.yearTo ?? null,
            },
            select: { id: true },
          });

          if (existing) {
            await tx.partCompatibility.update({
              where: { id: existing.id },
              data: { technicalNote: row.technicalNote },
            });
          } else {
            await tx.partCompatibility.create({
              data: {
                productId: product.id,
                motorcycleModelId: motoModel.id,
                yearFrom: row.yearFrom,
                yearTo: row.yearTo,
                technicalNote: row.technicalNote,
                isVerified: true,
              },
            });
          }
        });

        successRows++;
      } catch (err: any) {
        failedRows++;
        errorLog.push({
          row: index + 1,
          reason: err?.message || 'Error desconocido al vincular moto-repuesto.',
        });
      }
    }

    await this.prisma.importBatch.update({
      where: { id: batchId },
      data: {
        status: failedRows === 0 ? 'COMPLETED' : 'PARTIAL',
        successRows,
        failedRows,
        errorLog,
      },
    });

    return { processed: rows.length, successRows, failedRows };
  }
}
