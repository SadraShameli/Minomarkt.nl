import { Modules } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ORDERS_MODULE } from '../../../apps/medusa/src/modules/orders/index.ts';
import type { OrdersService } from '../../../apps/medusa/src/modules/orders/service.ts';
import { accountsOf, newAddress } from '../account/accounts.ts';
import { inventDish, inventOrder } from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';

const PDF = '%PDF-invented';

let shop: StartedShop;
let render: ReturnType<typeof Bun.serve>;
let orderId: string;
let number: number;
let key: string;

beforeAll(async () => {
    render = Bun.serve({
        fetch: () =>
            new Response(PDF, {
                headers: { 'content-type': 'application/pdf' },
            }),
        port: 0,
    });
    shop = await startShop({ settings: { RENDER_URL: render.url.href } });
    orderId = await inventOrder(shop.scope, await inventDish(shop.scope), {
        day: '2027-01-09',
        end: '17:15',
        start: '17:00',
    });
    const [record] = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId });
    if (!record) {
        throw new Error('The invented order has no record.');
    }
    number = record.visible_number;
    key = record.access_key;
});

afterAll(async () => {
    await shop.stop();
    await render.stop(true);
});

function ask(
    asked: number,
    question: string,
    token?: string,
): Promise<Response> {
    return shop.ask(`/store/shop/orders/${asked}/receipt?${question}`, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
    });
}

async function newAccount(): Promise<{ id: string; token: string }> {
    const { id } = await shop.scope
        .resolve(Modules.CUSTOMER)
        .createCustomers({ email: newAddress(), has_account: true });
    return { id, token: await accountsOf(shop).tokenOf(id) };
}

describe('the receipt of a customer', () => {
    it('opens with the private key', async () => {
        const answer = await ask(number, `key=${key}`);
        expect(answer.status).toBe(200);
        expect(answer.headers.get('content-type')).toContain('application/pdf');
        expect(answer.headers.get('content-disposition')).toMatch(/^inline/);
        expect(answer.headers.get('cache-control')).toBe('no-store, private');
        expect(await answer.text()).toBe(PDF);
    });

    it('gives the same answer for a wrong key and an unknown order', async () => {
        const wrong = await ask(number, 'key=invented');
        const without = await ask(number, '');
        const unknown = await ask(123, `key=${key}`);
        const answers = await Promise.all(
            [wrong, without, unknown].map(async (answer) => ({
                status: answer.status,
                text: await answer.text(),
            })),
        );
        expect(answers[0]?.status).toBe(404);
        expect(new Set(answers.map(({ text }) => text)).size).toBe(1);
        expect(new Set(answers.map(({ status }) => status)).size).toBe(1);
    });

    it('opens for the account of the order, not for another', async () => {
        const [owner, other] = [await newAccount(), await newAccount()];
        await shop.scope
            .resolve(Modules.ORDER)
            .updateOrders(orderId, { customer_id: owner.id });
        expect((await ask(number, '', owner.token)).status).toBe(200);
        expect((await ask(number, '', other.token)).status).toBe(404);
    });

    it('does not give a document of another order', async () => {
        const answer = await ask(number, `key=${key}&document=doc_other`);
        expect(answer.status).toBe(404);
    });

    it('is not there while the order waits for payment', async () => {
        const orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
        const [record] = await orders.listOrderRecords({ order_id: orderId });
        await orders.updateOrderRecords({
            id: record?.id ?? '',
            received_at: null,
            state: OrderState.WaitingForPayment,
        });
        const answer = await ask(number, `key=${key}`);
        expect(answer.ok).toBe(false);
        expect(answer.headers.get('content-type')).not.toContain('pdf');
    });
});
