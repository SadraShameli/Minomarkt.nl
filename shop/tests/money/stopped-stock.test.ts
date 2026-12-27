import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { withOrderLock } from '../../apps/medusa/src/lib/locks.ts';
import { CHOICES_MODULE } from '../../apps/medusa/src/modules/choices/index.ts';
import type { ChoicesService } from '../../apps/medusa/src/modules/choices/service.ts';
import { StepKind } from '../../apps/medusa/src/modules/orders/history.ts';
import { correctStep } from '../../apps/medusa/src/workflows/orders/correct-step.ts';
import { makeReady } from '../../apps/medusa/src/workflows/orders/make-ready.ts';
import { startPreparing } from '../../apps/medusa/src/workflows/orders/start-preparing.ts';
import { syncPayments } from '../../apps/medusa/src/workflows/payments/sync-payments.ts';
import { changeState } from '../../apps/medusa/src/workflows/place/change-state.ts';
import { startCancel } from '../../apps/medusa/src/workflows/refunds/cancel-order.ts';
import { freeChoiceStock } from '../../apps/medusa/src/workflows/stock/choice-stock.ts';
import {
    type FulfilledPieces,
    holdFulfilledStock,
} from '../../apps/medusa/src/workflows/stock/fulfilled-stock.ts';
import {
    readFreePieces,
    readStockItems,
    withAdjustedStock,
} from '../../apps/medusa/src/workflows/stock/stock-levels.ts';
import { askedBy } from '../integration/money/invented-order.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { waitFor } from './together.ts';
import { letTimePass } from './watch.ts';

const STOCK = 40;

const FulfilledOrder = z.object({
    fulfillments: z.tuple([
        z.object({
            id: z.string(),
            items: z.array(
                z.object({
                    inventory_item_id: z.string(),
                    line_item_id: z.string(),
                    quantity: z.coerce.number(),
                }),
            ),
            location_id: z.string(),
        }),
    ]),
});

type FulfilledOrder = z.infer<typeof FulfilledOrder>;

const requestCancel = createWorkflow(
    'stopped-stock-request-cancel',
    (input: WorkflowData<{ orderId: string }>) => {
        withOrderLock(input.orderId, () =>
            changeState(
                transform({ input }, ({ input: { orderId } }) => ({
                    actor: { kind: ActorKind.System } as const,
                    cause: CancelCause.Staff,
                    channel: Channel.System,
                    holdUntil: null,
                    kind: StepKind.Forward,
                    orderId,
                    reason: null,
                    seenState: null,
                    to: OrderState.CancelRequested,
                })),
            ),
        );
        return new WorkflowResponse(input.orderId);
    },
);

const onlyHoldAgain = createWorkflow(
    'stopped-stock-hold-again',
    (input: WorkflowData<{ pieces: FulfilledPieces[] }>) =>
        new WorkflowResponse(holdFulfilledStock(input)),
);

const onlyFreeChoices = createWorkflow(
    'stopped-stock-free-choices',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(freeChoiceStock(input)),
);

let shop: MoneyShop<PretendMollie>;
let owner: Awaited<ReturnType<MoneyShop['newStaff']>>;
let dish: TestDish;
let cart: NewCart;
let choiceVariantId: string;

async function readFulfilled(orderId: string): Promise<FulfilledOrder> {
    const { data } = await shop.scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'fulfillments.id',
                'fulfillments.items.inventory_item_id',
                'fulfillments.items.line_item_id',
                'fulfillments.items.quantity',
                'fulfillments.location_id',
            ],
            filters: { id: orderId },
        });
    return FulfilledOrder.parse(data[0]);
}

async function holdAgain(orderId: string): Promise<void> {
    const {
        fulfillments: [{ items, location_id }],
    } = await readFulfilled(orderId);
    await onlyHoldAgain(shop.scope).run({
        input: {
            pieces: items.map((item) => ({
                itemId: item.inventory_item_id,
                lineId: item.line_item_id,
                locationId: location_id,
                pieces: item.quantity,
            })),
        },
    });
}

async function undoOnOrder(orderId: string): Promise<void> {
    await holdAgain(orderId);
    const {
        fulfillments: [{ id, items }],
    } = await readFulfilled(orderId);
    await shop.scope.resolve(Modules.ORDER).cancelFulfillment({
        items: items.map((item) => ({
            id: item.line_item_id,
            quantity: item.quantity,
        })),
        order_id: orderId,
        reference: Modules.FULFILLMENT,
        reference_id: id,
    });
}

const STOPS = [
    ['right after its state', async () => undefined],
    [
        'after the choices',
        async (orderId: string) => {
            await onlyFreeChoices(shop.scope).run({ input: { orderId } });
        },
    ],
    ['after the stock of the dishes', holdAgain],
    ['after the order, before the fulfilment', undoOnOrder],
] as const;

async function readStock(scope: MedusaContainer): Promise<number[]> {
    const items = [
        ...(
            await readStockItems(scope, [dish.variantId, choiceVariantId])
        ).values(),
    ];
    const free = await readFreePieces(scope, items);
    return items.map(
        ({ itemId, locationId }) => free.get(`${itemId}:${locationId}`) ?? 0,
    );
}

async function readyOrder(way: WayToPay): Promise<string> {
    const { orderId } =
        way === WayToPay.Online
            ? await shop.paidOrder(cart)
            : await shop.order(cart, way);
    await waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
    for (const step of [startPreparing, makeReady]) {
        await step(shop.scope).run({ input: { ...askedBy(owner), orderId } });
    }
    return orderId;
}

beforeAll(async () => {
    shop = await startPretendMoneyShop();
    owner = await shop.newStaff(Role.Owner);
    dish = await shop.newDish({ priceCents: 1950, stock: STOCK });
    const group = await shop.newChoiceGroup({
        choices: [{ label: 'Extra saus', priceCents: 100, stock: STOCK }],
        dishId: dish.id,
    });
    const [choiceId = ''] = group.choiceIds;
    const [choice] = await shop.scope
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listChoices({ id: choiceId });
    choiceVariantId = choice?.variant_id ?? '';
    cart = {
        dishes: [
            {
                choices: [{ choiceIds: [choiceId], groupId: group.id }],
                dishId: dish.id,
            },
        ],
    };
});

afterAll(() => shop.stop());

describe.each([WayToPay.Online, WayToPay.Cash])('a ready order, %s', (way) => {
    it.each(STOPS)('is cancelled after a stop %s', async (_name, stop) => {
        const before = await readStock(shop.scope);
        const orderId = await readyOrder(way);
        await requestCancel(shop.scope).run({ input: { orderId } });
        await stop(orderId);
        for (let turn = 0; turn < 2; turn += 1) {
            await letTimePass(shop, orderId, 2);
            await syncPayments(shop.scope);
            expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
            expect(await readStock(shop.scope)).toEqual(before);
        }
        await shop.checkMoney(orderId);
    });

    it('goes back to preparing and is cancelled later', async () => {
        const before = await readStock(shop.scope);
        const orderId = await readyOrder(way);
        const used = await readStock(shop.scope);
        await correctStep(shop.scope).run({
            input: {
                ...askedBy(owner),
                orderId,
                reason: 'Verkeerde knop',
                seenState: OrderState.Ready,
            },
        });
        expect(await readStock(shop.scope)).toEqual(used);
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
        expect(await readStock(shop.scope)).toEqual(before);
    });
});

it('changes no stock when the row that proves it is not saved', async () => {
    const before = await readStock(shop.scope);
    const items = await readStockItems(shop.scope, [dish.variantId]);
    await expect(
        withAdjustedStock(
            shop.scope,
            [...items.values()].map((item) => ({ ...item, pieces: 3 })),
            () => Promise.reject(new Error('stopped')),
        ),
    ).rejects.toThrow('stopped');
    expect(await readStock(shop.scope)).toEqual(before);
});
