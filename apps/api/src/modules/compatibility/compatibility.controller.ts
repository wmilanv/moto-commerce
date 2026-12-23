import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Logger,
  NotFoundException,
  Optional,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Role } from '@prisma/client';
import { Queue } from 'bullmq';
import {
  BulkCompatibilityImportSchema,
  UuidParamSchema,
} from '@moto-commerce/shared';
import { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CompatibilityImportService } from './compatibility-import.service';
import { ImportCompatibilityJob } from './compatibility.processor';

@Controller('compatibility')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SELLER)
export class CompatibilityController {
  private readonly logger = new Logger(CompatibilityController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly compatibilityImportService: CompatibilityImportService,
    @Optional()
    @InjectQueue('compatibility-import')
    private readonly compatibilityQueue?: Queue<ImportCompatibilityJob>,
  ) {}

  @Post('import')
  async enqueueBulkImport(
    @Req() req: { user: { id: string } },
    @Body() rawBody: Record<string, unknown>,
  ) {
    const parsed = BulkCompatibilityImportSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Lote de compatibilidad invalido.',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const batch = await this.prisma.importBatch.create({
      data: {
        uploadedById: req.user.id,
        fileName: parsed.data.fileName,
        importType: 'PART_COMPATIBILITY',
        totalRows: parsed.data.rows.length,
        status: 'PROCESSING',
      },
      select: {
        id: true,
        status: true,
        totalRows: true,
      },
    });

    if (this.compatibilityQueue) {
      await this.compatibilityQueue.add(
        'process-batch',
        {
          batchId: batch.id,
          rows: parsed.data.rows,
        },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 50,
        },
      );
    } else {
      setImmediate(() => {
        this.compatibilityImportService
          .processBatch(batch.id, parsed.data.rows)
          .catch((err) => {
            this.logger.error(
              `Error procesando lote inline ${batch.id}: ${err?.message || err}`,
            );
          });
      });
    }

    return {
      batchId: batch.id,
      status: batch.status,
      totalRows: batch.totalRows,
      mode: this.compatibilityQueue ? 'queue' : 'inline',
    };
  }

  @Get('import/:batchId')
  async getImportBatchStatus(@Param('batchId') rawBatchId: string) {
    const parsedId = UuidParamSchema.safeParse(rawBatchId);
    if (!parsedId.success) {
      throw new BadRequestException('Identificador de lote invalido.');
    }

    const batch = await this.prisma.importBatch.findUnique({
      where: { id: parsedId.data },
      select: {
        id: true,
        fileName: true,
        status: true,
        totalRows: true,
        successRows: true,
        failedRows: true,
        errorLog: true,
        createdAt: true,
      },
    });

    if (!batch) {
      throw new NotFoundException('Lote de importacion no encontrado.');
    }

    return batch;
  }
}
