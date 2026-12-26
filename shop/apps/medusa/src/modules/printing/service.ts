import { MedusaService } from '@medusajs/framework/utils';
import { PrintJob } from './models/print-job';
import { PrintJobEvent } from './models/print-job-event';
import { PrintStation } from './models/print-station';

export class PrintingService extends MedusaService({
    PrintStation,
    PrintJob,
    PrintJobEvent,
}) {}
