import { asValue } from '@medusajs/framework/awilix';
import { OrderState } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OrderEventName } from '../../../src/modules/google-analytics/schemas.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { EventAnswer } from '../../../src/workflows/measuring/measured-orders.ts';
import { forgetVisitorNumber } from '../../../src/workflows/measuring/refuse-measuring.ts';
import { prepareOrderEvent } from '../../../src/workflows/measuring/send-order-event.ts';
import {
    hoursAgo,
    makeRecord,
    NOT_CHOSEN,
    NOW,
    ORDER,
    PretendOrder,
    YES,
} from './pretend-order.ts';
import { pretendRecords, type Row } from './pretend-records.ts';

const OTHER = { ...YES, clientId: '9876543210.1700000000' };

function hasNumber({ measuring }: Row, filters: Row): boolean {
    const { clientId } = filters.measuring as { clientId: string };
    return (measuring as { clientId: string }).clientId === clientId;
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('refusing to be measured afterwards', () => {
    it('removes the values of every order with the number', async () => {
        const orders = pretendRecords(
            { one: YES, other: OTHER, two: NOT_CHOSEN },
            hasNumber,
        );
        await forgetVisitorNumber(orders.scope, YES.clientId);
        expect(orders.measured()).toEqual(['other']);
    });

    it('answers the same for a number that nobody has', async () => {
        const orders = pretendRecords({ one: YES }, hasNumber);
        await expect(
            forgetVisitorNumber(orders.scope, '1.1'),
        ).resolves.toBeUndefined();
        expect(orders.measured()).toEqual(['one']);
    });

    it.each(['', '%', `GA1.1.${YES.clientId}`, `${YES.clientId} `])(
        'looks for nothing with "%s"',
        async (clientId) => {
            const orders = pretendRecords({ one: YES }, hasNumber);
            await forgetVisitorNumber(orders.scope, clientId);
            expect(orders.listOrderRecords).not.toHaveBeenCalled();
        },
    );

    it('sends nothing at a pickup afterwards', async () => {
        const order = new PretendOrder();
        const record = makeRecord({
            id: 'record',
            picked_up_at: hoursAgo(1),
            state: OrderState.PickedUp,
        });
        order.scope.register({
            [ORDERS_MODULE]: asValue({
                listOrderLineAmounts: async () => order.amounts,
                listOrderRecords: async (filters: Row) =>
                    'measuring' in filters && record.measuring === null
                        ? []
                        : [record],
                updateOrderRecords: async ({ data }: { data: Row }) =>
                    Object.assign(record, data),
            }),
        });
        const pickup = { event: OrderEventName.Purchase, orderId: ORDER };
        const before = await prepareOrderEvent(order.scope, pickup);
        expect(before.event).not.toBeNull();

        await forgetVisitorNumber(order.scope, NOT_CHOSEN.clientId);
        await expect(
            prepareOrderEvent(order.scope, pickup),
        ).resolves.toEqual({
            event: null,
            result: { answer: EventAnswer.Never },
        });
    });
});
