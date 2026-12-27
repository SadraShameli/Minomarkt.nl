import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '~/modules/orders/index';
import {
    readReadyTurn,
    readyKey,
} from '~/workflows/order-messages/ready-turn';

const { Preparing, Ready, Received } = OrderState;

const readTurn = createWorkflow(
    'ready-turn-test',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(readReadyTurn(input)),
);

async function keyAfter(before: readonly object[]): Promise<string> {
    const scope = createMedusaContainer();
    scope.register(
        ORDERS_MODULE,
        asValue({
            listOrderStateChanges: async () => [
                change('ordstch_9', Preparing, Ready),
                ...before,
            ],
        }),
    );
    const { result } = await readTurn(scope).run({
        input: { orderId: 'order_1' },
    });
    return readyKey('order_1', MessageKind.OrderReady, result);
}

const change = (id: string, from: OrderState | null, to: OrderState) => ({
    from_state: from,
    id,
    to_state: to,
});

describe('the key of the message that an order is ready', () => {
    it('is the plain one the first time, as the data move writes it', async () => {
        expect(
            await keyAfter([
                change('ordstch_2', Received, Preparing),
                change('ordstch_1', null, Received),
            ]),
        ).toBe('order:order_1:order_ready');
    });

    it('is a new one after a wrong "ready" was put right', async () => {
        expect(
            await keyAfter([
                change('ordstch_4', Ready, Preparing),
                change('ordstch_3', Preparing, Ready),
                change('ordstch_2', Received, Preparing),
            ]),
        ).toBe('order:order_1:order_ready:ordstch_4');
    });

    it('is another one for each next time', async () => {
        expect(
            await keyAfter([
                change('ordstch_6', Ready, Preparing),
                change('ordstch_5', Preparing, Ready),
                change('ordstch_4', Ready, Preparing),
            ]),
        ).toBe('order:order_1:order_ready:ordstch_6');
    });

    it('is a new one when the old shop made the order ready', async () => {
        expect(await keyAfter([change('ordstch_1', Ready, Preparing)])).toBe(
            'order:order_1:order_ready:ordstch_1',
        );
    });
});
