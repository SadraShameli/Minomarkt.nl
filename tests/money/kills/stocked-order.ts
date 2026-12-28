import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import {
    makeReady,
    startPreparing,
} from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { readStockItems } from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { roundToCents } from '@minomarkt/money';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import {
    BookingState,
    OrderState,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { expect } from 'vitest';
import { z } from 'zod';

import type { MoneyShop, NewCart } from '../shop.ts';
import { waitFor } from '../together.ts';
import { readRefunds } from '../watch.ts';

const DISH_CENTS = 1950;
const CHOICE_CENTS = 100;
export const TOTAL_CENTS = DISH_CENTS + CHOICE_CENTS;
export const STOCK = 10;

export const NEVER_ORDERED = { held: 0, stocked: STOCK } as const;
export const HELD_ONCE = { held: 1, stocked: STOCK } as const;
export const USED_ONCE = { held: 0, stocked: STOCK - 1 } as const;

const STEPS: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

const GIVEN_BACK: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Done,
]);

interface StockSeen {
    readonly held: number;
    readonly stocked: number;
}

interface StockedCart {
    readonly cart: NewCart;
    readonly readStock: () => Promise<StockSeen[]>;
}

const OrderAtMedusa = z.object({
    items: z.array(z.object({ id: z.string(), quantity: z.coerce.number() })),
    payment_collections: z
        .array(
            z.object({
                payments: z
                    .array(
                        z.object({
                            refunds: z
                                .array(z.object({ amount: z.coerce.string() }))
                                .nullish(),
                        }),
                    )
                    .nullish(),
            }),
        )
        .nullish(),
    status: z.string(),
    total: z.coerce.string(),
});

const FulfillmentsAtMedusa = z.array(
    z.object({
        canceled_at: z.unknown(),
        delivered_at: z.unknown(),
        id: z.string(),
    }),
);

export async function readStockOf(
    { scope }: MoneyShop,
    variantIds: readonly string[],
): Promise<StockSeen[]> {
    const items = await readStockItems(scope, variantIds);
    const levels = await scope.resolve(Modules.INVENTORY).listInventoryLevels({
        inventory_item_id: [...items.values()].map(({ itemId }) => itemId),
    });
    return variantIds.map((variantId) => {
        const level = levels.find(
            ({ inventory_item_id }) =>
                inventory_item_id === items.get(variantId)?.itemId,
        );
        if (!level) {
            throw new Error(`Variant ${variantId} has no stock.`);
        }
        return {
            held: level.reserved_quantity,
            stocked: level.stocked_quantity,
        };
    });
}

export async function newStockedCart(shop: MoneyShop): Promise<StockedCart> {
    const dish = await shop.newDish({ priceCents: DISH_CENTS, stock: STOCK });
    const group = await shop.newChoiceGroup({
        choices: [
            { label: 'Extra saus', priceCents: CHOICE_CENTS, stock: STOCK },
        ],
        dishId: dish.id,
    });
    const choiceIds = [...group.choiceIds];
    const [choice] = await shop.scope
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listChoices({ id: choiceIds });
    if (!choice) {
        throw new Error('The choice was not made.');
    }
    return {
        cart: {
            dishes: [
                {
                    choices: [{ choiceIds, groupId: group.id }],
                    dishId: dish.id,
                },
            ],
        },
        readStock: () => readStockOf(shop, [dish.variantId, choice.variant_id]),
    };
}

export async function orderUpTo(
    shop: MoneyShop,
    staff: Actor,
    cart: NewCart,
    way: WayToPay,
    last: OrderState,
): Promise<string> {
    const { orderId } = await shop.order(cart, way);
    if (last === OrderState.WaitingForPayment) {
        return orderId;
    }
    if (way === WayToPay.Online) {
        await shop.pay(orderId);
    }
    await waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
    const step = () => ({ ...askedBy(staff), orderId });
    for (const state of STEPS.slice(1, STEPS.indexOf(last) + 1)) {
        if (state === OrderState.Preparing) {
            await startPreparing(shop.scope).run({ input: step() });
        } else if (state === OrderState.Ready) {
            await makeReady(shop.scope).run({ input: step() });
        } else {
            await handOver(shop.scope, step());
        }
    }
    expect(await shop.readState(orderId)).toBe(last);
    return orderId;
}

export async function readPlaces(
    { scope }: MoneyShop,
    orderId: string,
): Promise<BookingState[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings({ order_id: orderId });
    return bookings.map(({ state }) => state);
}

export async function readOpenFulfillments(shop: MoneyShop, orderId: string) {
    const items = await shop.readItems(orderId);
    const { data } = await shop.scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'fulfillment',
            fields: ['canceled_at', 'delivered_at', 'id'],
            filters: { items: { line_item_id: items.map(({ id }) => id) } },
        });
    return FulfillmentsAtMedusa.parse(data).filter(
        ({ canceled_at }) => !canceled_at,
    );
}

export async function countNotes(
    { scope }: MoneyShop,
    orderId: string,
    words: string,
): Promise<number> {
    const notes = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderNotes({ order_id: orderId });
    return notes.filter(({ text }) => text.includes(words)).length;
}

export async function readGivenBack(
    shop: MoneyShop,
    orderId: string,
): Promise<number[]> {
    const refunds = await readRefunds(shop, orderId);
    return refunds
        .filter(({ state }) => GIVEN_BACK.has(state))
        .map((refund) => refund.amount_cents);
}

async function readAtMedusa({ scope }: MoneyShop, orderId: string) {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
                'items.id',
                'items.quantity',
                'payment_collections.payments.refunds.amount',
                'status',
                'total',
            ],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const order = OrderAtMedusa.parse(data[0]);
    const transactions = await scope
        .resolve(Modules.ORDER)
        .listOrderTransactions({ order_id: orderId });
    return {
        pieces: Object.fromEntries(
            order.items
                .filter(({ quantity }) => quantity > 0)
                .map(({ id, quantity }) => [id, quantity]),
        ),
        refundedCents: (order.payment_collections ?? [])
            .flatMap(({ payments }) => payments ?? [])
            .flatMap(({ refunds }) => refunds ?? [])
            .reduce((sum, { amount }) => sum + roundToCents(amount), 0),
        status: order.status,
        totalCents: roundToCents(order.total),
        transactionCents: transactions.reduce(
            (sum, { amount }) => sum + roundToCents(String(amount)),
            0,
        ),
    };
}

export async function expectSameAtMedusa(
    shop: MoneyShop,
    orderId: string,
): Promise<void> {
    const { backCents, paidCents, refundedCents } =
        await shop.checkMoney(orderId);
    const lines = await shop.scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts({ order_id: orderId });
    const takenBack = await shop.scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listCashPayments({ order_id: orderId, taken_back_at: { $ne: null } });
    expect(await readAtMedusa(shop, orderId)).toMatchObject({
        refundedCents: takenBack.reduce(
            (sum, cash) => sum + cash.amount_cents,
            refundedCents,
        ),
        transactionCents: paidCents - backCents,
    });
    expect((await readAtMedusa(shop, orderId)).pieces).toEqual(
        Object.fromEntries(
            lines
                .filter(({ amount }) => amount > 0)
                .map((line) => [line.line_item_id, line.amount]),
        ),
    );
}

export async function expectSameTotalAtMedusa(
    shop: MoneyShop,
    orderId: string,
): Promise<void> {
    const { backCents, openCents, paidCents } = await shop.checkMoney(orderId);
    expect((await readAtMedusa(shop, orderId)).totalCents).toBe(
        paidCents - backCents + openCents,
    );
}

export async function expectCancelled(
    shop: MoneyShop,
    orderId: string,
): Promise<void> {
    expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
    expect(await shop.checkMoney(orderId)).toMatchObject({
        leftToRefundCents: 0,
        onTheWayCents: 0,
        openCents: 0,
    });
    const rows = await shop.readLedger(orderId);
    expect(rows.reduce((sum, { netCents }) => sum + netCents, 0)).toBe(0);
    expect(rows.reduce((sum, { vatCents }) => sum + vatCents, 0)).toBe(0);
    expect(new Set(await readPlaces(shop, orderId))).toEqual(
        new Set([BookingState.Freed]),
    );
    expect((await readAtMedusa(shop, orderId)).status).toBe('canceled');
    await expectSameAtMedusa(shop, orderId);
}
