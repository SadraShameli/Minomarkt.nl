import { MedusaService } from '@medusajs/framework/utils';
import { Document } from './models/document';

export class DocumentsService extends MedusaService({
    Document,
}) {}
