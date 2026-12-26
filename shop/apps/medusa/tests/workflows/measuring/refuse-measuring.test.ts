import { asValue } from '@medusajs/framework/awilix';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import {
    EventAnswer,
    readKeptMeasuring,
} from '../../../src/workflows/measuring/measured-orders.ts';
import { prepareAlgoliaOrder } from '../../../src/workflows/measuring/send-algolia-order.ts';
import { forgetVisitorNumber } from '../../../src/workflows/measuring/refuse-measuring.ts';
import {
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
        const record = makeRecord({ id: 'record', measuring: YES });
        order.records = [record];
        order.scope.register({
            [ORDERS_MODULE]: asValue({
                listOrderRecords: async () =>
                    record.measuring === null ? [] : [record],
                updateOrderRecords: async ({ data }: { data: Row }) =>
                    Object.assign(record, data),
            }),
        });
        await forgetVisitorNumber(order.scope, YES.clientId);
        expect(record.measuring).toBeNull();
        expect(
            readKeptMeasuring({ channel: 'site', measuring: null }),
        ).toBeNull();
        await expect(
            prepareAlgoliaOrder(order.scope, { orderId: ORDER }),
        ).resolves.toMatchObject({ result: { answer: EventAnswer.Never } });
    });
});
