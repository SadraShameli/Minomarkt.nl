import type { Context, DAL, InferTypeOf } from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';

import { OrderLineAmount } from './models/order-line-amount';
import { OrderNote } from './models/order-note';
import { OrderRecord } from './models/order-record';
import { OrderStateChange } from './models/order-state-change';

type StateChange = Omit<
    InferTypeOf<typeof OrderStateChange>,
    'created_at' | 'deleted_at' | 'id' | 'updated_at'
>;

type NewNote = Pick<
    InferTypeOf<typeof OrderNote>,
    'from_customer' | 'order_id' | 'person' | 'text'
>;

export type StateColumns = Pick<
    InferTypeOf<typeof OrderRecord>,
    'ended_at' | 'hold_until' | 'id' | 'picked_up_at' | 'received_at' | 'state'
>;

export class OrdersService extends MedusaService({
    OrderLineAmount,
    OrderNote,
    OrderRecord,
    OrderStateChange,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    saveState(
        record: StateColumns,
        change: StateChange,
        note: NewNote | null = null,
    ): Promise<string | null> {
        return this.baseRepository_.transaction(async (transactionManager) => {
            const context: Context = { transactionManager };
            await this.updateOrderRecords(record, context);
            await this.createOrderStateChanges(change, context);
            return note === null
                ? null
                : (await this.createOrderNotes(note, context)).id;
        });
    }
}
