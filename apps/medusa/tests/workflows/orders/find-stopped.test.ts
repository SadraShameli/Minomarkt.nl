import { asValue } from '@medusajs/framework/awilix';
import {
    ContainerRegistrationKeys,
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { addMinutes } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { StateChangeRow } from '~/modules/orders/history';
import { findHalfOrders } from '~/workflows/orders/find-stopped';

const START = new Date('2027-01-09T16:00:00.000Z');

interface Asked {
    readonly entity: string;
    readonly filters: { readonly id?: string[]; readonly order_id?: string[] };
}

const graph = vi.fn<(asked: Asked) => Promise<{ data: unknown[] }>>();
const fulfilledAt = new Map<string, Date>();

function makeScope() {
    const scope = createMedusaContainer();
    scope.register({
        [ContainerRegistrationKeys.QUERY]: asValue({ graph }),
        [Modules.INVENTORY]: asValue({ listReservationItems: async () => [] }),
    });
    return scope;
}

function took(orderId: string, ...states: OrderState[]): StateChangeRow[] {
    return states.map((state, step) => ({
        cause: null,
        changed_at: addMinutes(START, step * 10),
        channel: Channel.Dashboard,
        created_at: addMinutes(START, step * 10),
        deleted_at: null,
        from_state: states[step - 1] ?? null,
        id: `ordstch_${orderId}_${step}`,
        order_id: orderId,
        person: null,
        reason: null,
        to_state: state,
        updated_at: addMinutes(START, step * 10),
    }));
}

beforeEach(() => {
    fulfilledAt.clear();
    graph.mockReset().mockImplementation(async ({ entity, filters }) => ({
        data:
            entity === 'order_fulfillment'
                ? (filters.order_id ?? [])
                      .filter((id) => fulfilledAt.has(id))
                      .map((id) => ({ order_id: id }))
                : (filters.id ?? []).map((id) => {
                      const madeAt = fulfilledAt.get(id);
                      return {
                          fulfillments: madeAt
                              ? [
                                    {
                                        canceled_at: null,
                                        created_at: madeAt,
                                        delivered_at: null,
                                    },
                                ]
                              : [],
                          id,
                          items: [
                              {
                                  detail: { fulfilled_quantity: 0 },
                                  id: `ordli_${id}`,
                                  quantity: 1,
                              },
                          ],
                      };
                  }),
    }));
});

describe('findHalfOrders', () => {
    it('reads no order that was never ready and has no fulfillment', async () => {
        const changes = [
            ...took('order_1', OrderState.Received),
            ...took('order_2', OrderState.Received, OrderState.Preparing),
        ];
        expect(await findHalfOrders(makeScope(), changes)).toEqual([]);
        expect(graph).toHaveBeenCalledOnce();
        expect(graph.mock.calls[0]?.[0]).toMatchObject({
            entity: 'order_fulfillment',
            filters: { order_id: ['order_1', 'order_2'] },
        });
    });

    it('finds a ready that stopped halfway', async () => {
        const changes = [
            ...took('order_1', OrderState.Received),
            ...took('order_2', OrderState.Received, OrderState.Ready),
        ];
        expect(await findHalfOrders(makeScope(), changes)).toEqual(['order_2']);
    });

    it.each([
        ['after a ready', [OrderState.Ready, OrderState.Preparing]],
        ['without a ready', [OrderState.Received, OrderState.Preparing]],
    ])('finds a fulfillment that stayed behind %s', async (_, states) => {
        fulfilledAt.set('order_1', START);
        const changes = took('order_1', ...states);
        expect(await findHalfOrders(makeScope(), changes)).toEqual(['order_1']);
    });
});
