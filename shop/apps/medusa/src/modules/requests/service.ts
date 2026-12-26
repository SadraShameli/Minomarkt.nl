import { MedusaService } from '@medusajs/framework/utils';
import { FormRequest } from './models/form-request';
import { FormRequestEvent } from './models/form-request-event';

export class RequestsService extends MedusaService({
    FormRequest,
    FormRequestEvent,
}) {}
