import { MedusaService } from '@medusajs/framework/utils';
import { OrderLineAmount } from './models/order-line-amount.ts';
import { OrderNote } from './models/order-note.ts';
import { OrderRecord } from './models/order-record.ts';
import { OrderStateChange } from './models/order-state-change.ts';

export class OrdersService extends MedusaService({
    OrderLineAmount,
    OrderNote,
    OrderRecord,
    OrderStateChange,
}) {}
