import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import {
  CompatibilityImportRow,
  CompatibilityImportService,
} from './compatibility-import.service';

export interface ImportCompatibilityJob {
  batchId: string;
  rows: CompatibilityImportRow[];
}

@Processor('compatibility-import', { concurrency: 2 })
export class CompatibilityProcessor extends WorkerHost {
  constructor(
    private readonly compatibilityImportService: CompatibilityImportService,
  ) {
    super();
  }

  async process(job: Job<ImportCompatibilityJob>) {
    const { batchId, rows } = job.data;
    return this.compatibilityImportService.processBatch(batchId, rows);
  }
}
