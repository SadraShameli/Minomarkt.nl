import { model } from '@medusajs/framework/utils';
import { CancelCause, OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

export const OrderStateChange = model
    .define('order_state_change', {
        id: model.id({ prefix: 'ordstch' }).primaryKey(),
        order_id: model.text(),
        from_state: model.enum(OrderState).nullable(),
        to_state: model.enum(OrderState),
        person: model.text().nullable(),
        channel: model.enum(Channel),
        changed_at: model.dateTime(),
        cause: model.enum(CancelCause).nullable(),
        reason: model.text().nullable(),
    })
    .indexes([
        { on: ['order_id', 'changed_at'] },
        { on: ['to_state', 'changed_at'] },
        { on: ['changed_at'] },
    ]);
