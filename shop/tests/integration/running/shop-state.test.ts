import { Modules } from '@medusajs/framework/utils';
import { ShopCheck, ShopPart } from '@minomarkt/shared/shapes/shop-check';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { OrderState, WayToPay } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subSeconds } from 'date-fns';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { type StartedShop, startShop } from '../start.ts';

const ORDER_NUMBER = 987_654;

let shop: StartedShop;
let orders: OrdersService;

async function askCheck(): Promise<string> {
    const answer = await shop.ask('/internal/check');
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    return answer.text();
}

async function readPart(part: ShopPart) {
    return ShopCheck.parse(JSON.parse(await askCheck())).parts[part];
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
});

afterAll(() => shop.stop());

describe('the check of the shop', () => {
    it('answers 404 without the key of the site', async () => {
        const answer = await fetch(`${shop.server.address}/internal/check`);
        expect(answer.status).toBe(404);
    });

    it('sees the database, Redis and the worker', async () => {
        expect(await readPart(ShopPart.Database)).toBe('good');
        expect(await readPart(ShopPart.Redis)).toBe('good');
        await expect
            .poll(() => readPart(ShopPart.Worker), {
                interval: 5000,
                timeout: 90_000,
            })
            .toBe('good');
    }, 120_000);

    it('is not good while staff do not know an order of 2 minutes ago', async () => {
        const { id: orderId } = await shop.scope
            .resolve(Modules.ORDER)
            .createOrders({
                currency_code: 'eur',
                email: 'klant@example.test',
                shipping_address: { first_name: 'Verzonnen' },
            });
        const record = await orders.createOrderRecords({
            access_key: 'invented-access',
            channel: Channel.Site,
            order_id: orderId,
            placed_at: subSeconds(new Date(), 100),
            received_at: subSeconds(new Date(), 100),
            state: OrderState.Received,
            visible_number: ORDER_NUMBER,
            way_to_pay: WayToPay.Cash,
        });
        expect(await readPart(ShopPart.Orders)).toBe('good');
        await orders.updateOrderRecords({
            id: record.id,
            received_at: subSeconds(new Date(), 121),
        });
        const answer = await askCheck();
        expect(ShopCheck.parse(JSON.parse(answer))).toMatchObject({
            parts: { orders: 'not good' },
            shop: 'not good',
        });
        for (const secret of [ORDER_NUMBER, orderId, 'Verzonnen', 'klant@']) {
            expect(answer).not.toContain(String(secret));
        }
        await shop.scope.resolve<SystemService>(SYSTEM_MODULE).addMessages([
            {
                channel: MessageChannel.Email,
                dueAt: new Date(),
                key: `told:${orderId}`,
                kind: MessageKind.ShopOrderNew,
                person: null,
                place: null,
                receiver: null,
                result: null,
                sentAt: new Date(),
                state: MessageState.Sent,
                subject: `order:${orderId}`,
                values: null,
            },
        ]);
        expect(await readPart(ShopPart.Orders)).toBe('good');
    });
});
