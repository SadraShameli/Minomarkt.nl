import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { SYSTEM_MODULE } from '@minomarkt/medusa/src/modules/system/index';
import type { SystemService } from '@minomarkt/medusa/src/modules/system/service';
import { checkChoiceStock } from '@minomarkt/medusa/src/workflows/catalogue/check-choice-stock';
import {
    countedStock,
    readVariantStock,
    type StockWish,
    writeVariantStock,
} from '@minomarkt/medusa/src/workflows/catalogue/variant-stock';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    AmountPart,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import { subHours } from 'date-fns';
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { readId } from '../money/invented-order.ts';
import { type StartedShop, startShop } from '../start.ts';
import { choicesOf, makeGroup, makeProduct } from './catalogue.ts';

const NUMBER = 10;
const PIECES = 2;

const setNumber = createWorkflow(
    'set-number-of-invented-choice',
    (input: WorkflowData<{ wishes: StockWish[] }>) => {
        writeVariantStock(input);
        return new WorkflowResponse(null);
    },
);

let shop: StartedShop;
let orders: OrdersService;
let choiceId: string;
let variantId: string;
let lastNumber = 600_000;

async function stockNow(): Promise<number[]> {
    const stock = (await readVariantStock(shop.scope, [variantId])).get(
        variantId,
    );
    return [stock?.stock ?? 0, stock?.held ?? 0];
}

async function setChoiceNumber(stock: number | null): Promise<void> {
    const stored = await readVariantStock(shop.scope, [variantId]);
    const seen = countedStock(stored.get(variantId));
    await setNumber(shop.scope).run({
        input: { wishes: [{ name: 'Saus', seen, stock, variantId }] },
    });
}

async function newOrder(state: OrderState) {
    const { productId } = await makeProduct(shop.scope, 5);
    const order = await shop.scope.resolve(Modules.ORDER).createOrders({
        currency_code: 'eur',
        email: 'klant@example.test',
        items: [
            {
                metadata: {
                    choices: [
                        {
                            choiceId,
                            groupId: 'group_invented',
                            groupTitle: 'Saus',
                            label: 'Knoflooksaus',
                            priceCents: 0,
                        },
                    ],
                },
                product_id: productId,
                quantity: PIECES,
                title: 'Soep',
                unit_price: 5,
            },
        ],
        shipping_methods: [
            {
                amount: 0,
                name: 'Afhalen',
                shipping_option_id: await readId(shop.scope, 'shipping_option'),
            },
        ],
    });
    const lineId = order.items?.[0]?.id ?? '';
    lastNumber += 1;
    await orders.createOrderRecords({
        access_key: crypto.randomUUID(),
        channel: Channel.Site,
        order_id: order.id,
        placed_at: subHours(new Date(), 1),
        state,
        visible_number: lastNumber,
        way_to_pay: WayToPay.Cash,
    });
    await orders.createOrderStateChanges({
        changed_at: new Date(),
        channel: Channel.Site,
        order_id: order.id,
        to_state: state,
    });
    await orders.createOrderLineAmounts({
        amount: PIECES,
        choices: [],
        coupon_cents: 0,
        gross_cents: 1000,
        line_item_id: lineId,
        name: 'Soep',
        net_cents: 1000,
        order_id: order.id,
        package_cents: 0,
        part: AmountPart.Goods,
        points_cents: 0,
        vat_cents: 83,
        vat_rate: 900,
    });
    return { lineId, orderId: order.id };
}

async function reserve(lineId: string, quantity: number): Promise<void> {
    const stock = (await readVariantStock(shop.scope, [variantId])).get(
        variantId,
    );
    const { id } = await shop.scope
        .resolve(Modules.INVENTORY)
        .createReservationItems({
            allow_backorder: true,
            external_id: `${lineId}:${choiceId}`,
            inventory_item_id: stock?.itemId ?? '',
            location_id: stock?.locationId ?? '',
            metadata: { givenBack: [], used: 0 },
            quantity,
        });
    await shop.scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)('reservation_item')
        .where({ id })
        .update({ created_at: subHours(new Date(), 1) });
}

async function moveTo(orderId: string, state: OrderState): Promise<void> {
    const [record] = await orders.listOrderRecords({ order_id: orderId });
    await orders.updateOrderRecords({ id: record?.id ?? '', state });
}

beforeAll(async () => {
    shop = await startShop();
    orders = shop.scope.resolve<OrdersService>(ORDERS_MODULE);
});

afterAll(async () => {
    await shop.stop();
});

beforeEach(async () => {
    [choiceId = ''] = (await makeGroup(shop.scope, [0.5])).choiceIds;
    variantId = (await choicesOf(shop.scope).retrieveChoice(choiceId))
        .variant_id;
    await setChoiceNumber(NUMBER);
});

describe('the check of the stock of choices', () => {
    it('holds what is missing, and changes nothing after that', async () => {
        await newOrder(OrderState.Received);
        expect((await checkChoiceStock(shop.scope)).repaired).toBe(1);
        expect(await stockNow()).toEqual([NUMBER, PIECES]);
        expect(await checkChoiceStock(shop.scope)).toMatchObject({
            repaired: 0,
            wrong: 0,
        });
        expect(await stockNow()).toEqual([NUMBER, PIECES]);
    });

    it('keeps one of two for the same choice', async () => {
        const { lineId } = await newOrder(OrderState.Preparing);
        await reserve(lineId, PIECES);
        await reserve(lineId, PIECES);
        await checkChoiceStock(shop.scope);
        expect(await stockNow()).toEqual([NUMBER, PIECES]);
        expect((await checkChoiceStock(shop.scope)).repaired).toBe(0);
    });

    it.each([
        [OrderState.Cancelled, [NUMBER, 0]],
        [OrderState.Ready, [NUMBER - PIECES, 0]],
    ])('finishes what stayed behind on "%s"', async (state, after) => {
        const { lineId } = await newOrder(state);
        await reserve(lineId, PIECES);
        await checkChoiceStock(shop.scope);
        expect(await stockNow()).toEqual(after);
        expect((await checkChoiceStock(shop.scope)).repaired).toBe(0);
    });

    it('takes nothing for an order that was ready before', async () => {
        await setChoiceNumber(null);
        const { orderId } = await newOrder(OrderState.Received);
        await moveTo(orderId, OrderState.PickedUp);
        await setChoiceNumber(NUMBER);
        await checkChoiceStock(shop.scope);
        expect(await stockNow()).toEqual([NUMBER, 0]);
    });

    it('goes on after an order that cannot be read', async () => {
        const { orderId: unreadable } = await newOrder(OrderState.Received);
        await newOrder(OrderState.Received);
        const list = orders.listOrderStateChanges.bind(orders);
        const read = vi
            .spyOn(orders, 'listOrderStateChanges')
            .mockImplementation(async (filters?: object, ...rest) => {
                if (JSON.stringify(filters).includes(unreadable)) {
                    throw new Error('invented fault');
                }
                return list(filters, ...rest);
            });
        await expect(checkChoiceStock(shop.scope)).rejects.toThrow(
            AggregateError,
        );
        read.mockRestore();
        expect(await stockNow()).toEqual([NUMBER, PIECES]);
        expect((await checkChoiceStock(shop.scope)).repaired).toBe(1);
    });

    it('tells once about stock that is held for no order', async () => {
        await reserve(`ordli_${crypto.randomUUID().replaceAll('-', '')}`, 1);
        expect((await checkChoiceStock(shop.scope)).wrong).toBe(1);
        await checkChoiceStock(shop.scope);
        const alerts = await shop.scope
            .resolve<SystemService>(SYSTEM_MODULE)
            .listMessages({
                channel: 'dashboard',
                kind: AlertKind.ChoiceStockWrong,
            });
        expect(alerts).toHaveLength(1);
    });
});
