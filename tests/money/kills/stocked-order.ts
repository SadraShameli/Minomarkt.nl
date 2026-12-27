import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { PICKUP_MODULE } from '@minomarkt/medusa/src/modules/pickup/index';
import type { PickupService } from '@minomarkt/medusa/src/modules/pickup/service';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { makeReady } from '@minomarkt/medusa/src/workflows/orders/make-ready';
import { startPreparing } from '@minomarkt/medusa/src/workflows/orders/start-preparing';
import { readStockItems } from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import {
    BookingState,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { askedBy } from '@minomarkt/tests/integration/money/invented-order';
import { expect } from 'vitest';
import { z } from 'zod';

import type { MoneyShop, NewCart } from '../shop.ts';
import { waitFor } from '../together.ts';

const DISH_CENTS = 1950;
const CHOICE_CENTS = 100;
export const TOTAL_CENTS = DISH_CENTS + CHOICE_CENTS;
const STOCK = 10;

export const HELD_ONCE = { held: 1, stocked: STOCK } as const;
export const USED_ONCE = { held: 0, stocked: STOCK - 1 } as const;

const STEPS: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.PickedUp,
];

export interface StockSeen {
    readonly held: number;
    readonly stocked: number;
}

interface StockedCart {
    readonly cart: NewCart;
    readonly readStock: () => Promise<StockSeen[]>;
}

const FulfillmentsAtMedusa = z.array(
    z.object({
        canceled_at: z.unknown(),
        delivered_at: z.unknown(),
        id: z.string(),
    }),
);

async function readStockOf(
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
            held: Number(level.reserved_quantity),
            stocked: Number(level.stocked_quantity),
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
        switch (state) {
            case OrderState.Preparing: {
                await startPreparing(shop.scope).run({ input: step() });
                break;
            }
            case OrderState.Ready: {
                await makeReady(shop.scope).run({ input: step() });
                break;
            }
            default: {
                await handOver(shop.scope, step());
            }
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
