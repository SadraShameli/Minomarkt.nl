import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { createOrderFulfillmentWorkflow } from '@medusajs/medusa/core-flows';
import { repairOrders } from '@minomarkt/medusa/src/jobs/repair-orders';
import { withOrderLock } from '@minomarkt/medusa/src/lib/locks';
import { CHOICES_MODULE } from '@minomarkt/medusa/src/modules/choices/index';
import type { ChoicesService } from '@minomarkt/medusa/src/modules/choices/service';
import { StepKind } from '@minomarkt/medusa/src/modules/orders/history';
import { ORDERS_MODULE } from '@minomarkt/medusa/src/modules/orders/index';
import type { OrdersService } from '@minomarkt/medusa/src/modules/orders/service';
import { PAYMENTS_MODULE } from '@minomarkt/medusa/src/modules/payments/index';
import type { PaymentsService } from '@minomarkt/medusa/src/modules/payments/service';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import {
    readVariantStock,
    type StockWish,
    writeVariantStock,
} from '@minomarkt/medusa/src/workflows/catalogue/variant-stock';
import { correctStep } from '@minomarkt/medusa/src/workflows/orders/correct-step';
import { handOver } from '@minomarkt/medusa/src/workflows/orders/hand-over';
import { notPickedUp } from '@minomarkt/medusa/src/workflows/orders/not-picked-up';
import { syncPayments } from '@minomarkt/medusa/src/workflows/payments/sync-payments';
import { changeState } from '@minomarkt/medusa/src/workflows/place/change-state';
import { startCancel } from '@minomarkt/medusa/src/workflows/refunds/cancel-order';
import { readOrder } from '@minomarkt/medusa/src/workflows/staff-orders/read/read-order';
import {
    makeReady,
    startPreparing,
} from '@minomarkt/medusa/src/workflows/staff-orders/staff-steps';
import { freeChoiceStock } from '@minomarkt/medusa/src/workflows/stock/choice-stock';
import {
    readFreePieces,
    readStockItems,
    withAdjustedStock,
} from '@minomarkt/medusa/src/workflows/stock/stock-levels';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    OrderState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { askedBy, problemOf } from '../integration/money/invented-order.ts';
import { changeDishes } from './change.ts';
import type { PretendMollie } from './mollie.ts';
import { startPretendMoneyShop } from './setup.ts';
import type { MoneyShop, NewCart, TestDish } from './shop.ts';
import { waitFor } from './together.ts';
import { letTimePass, readMessages } from './watch.ts';

const STOCK = 40;
const NOTE = 'Verkeerde knop';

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

const onlyFreeChoices = createWorkflow(
    'stopped-stock-free-choices',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(freeChoiceStock(input)),
);

const writeStock = createWorkflow(
    'stopped-stock-write-stock',
    (input: WorkflowData<{ wishes: StockWish[] }>) =>
        new WorkflowResponse(writeVariantStock(input)),
);

interface OnlyStep {
    readonly actor: Actor;
    readonly from: OrderState;
    readonly kind: StepKind;
    readonly orderId: string;
    readonly to: OrderState;
}

const onlyStep = createWorkflow(
    'stopped-stock-step',
    (input: WorkflowData<OnlyStep>) => {
        withOrderLock(input.orderId, () =>
            changeState(
                transform({ input }, ({ input: { from, ...step } }) => ({
                    ...step,
                    cause: null,
                    channel: Channel.Dashboard,
                    holdUntil: null,
                    note: step.kind === StepKind.Correction ? NOTE : undefined,
                    reason: null,
                    seenState: from,
                })),
            ),
        );
        return new WorkflowResponse(input.orderId);
    },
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
    const { fulfillments } = await readFulfilled(orderId);
    const [{ items, location_id }] = fulfillments;
    const inventory = shop.scope.resolve(Modules.INVENTORY);
    await inventory.createReservationItems(
        items.map((item) => ({
            allow_backorder: true,
            inventory_item_id: item.inventory_item_id,
            line_item_id: item.line_item_id,
            location_id,
            quantity: item.quantity,
        })),
    );
    await inventory.adjustInventory(
        items.map((item) => ({
            adjustment: item.quantity,
            inventoryItemId: item.inventory_item_id,
            locationId: location_id,
        })),
    );
}

async function forgetOnOrder(orderId: string): Promise<void> {
    const { fulfillments } = await readFulfilled(orderId);
    const [{ id, items }] = fulfillments;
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

async function unlink(orderId: string): Promise<void> {
    const { fulfillments } = await readFulfilled(orderId);
    const [{ id }] = fulfillments;
    await shop.scope.resolve(ContainerRegistrationKeys.LINK).dismiss({
        [Modules.ORDER]: { order_id: orderId },
        [Modules.FULFILLMENT]: { fulfillment_id: id },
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
    [
        'after the order, before the fulfilment',
        async (orderId: string) => {
            await holdAgain(orderId);
            await forgetOnOrder(orderId);
        },
    ],
] as const;

async function repairTwice(orderId: string): Promise<void> {
    for (let turn = 0; turn < 2; turn += 1) {
        await letTimePass(shop, orderId, 4);
        await repairOrders(shop.scope);
    }
}

async function readStepBack(orderId: string) {
    const [lines, notes] = await Promise.all([
        shop.scope.resolve<StaffService>(STAFF_MODULE).listActionLogs({
            action: StaffAction.OrderCorrectStep,
            subject: orderId,
        }),
        shop.scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderNotes({ order_id: orderId }),
    ]);
    return {
        fulfillments: await readFulfillments(orderId),
        notes: notes.map(({ text }) => text),
        people: lines.map(({ person }) => person),
    };
}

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

async function preparedOrder(way: WayToPay): Promise<string> {
    const { orderId } =
        way === WayToPay.Online
            ? await shop.paidOrder(cart)
            : await shop.order(cart, way);
    await waitFor(
        'The received order',
        () => shop.readState(orderId),
        (state) => state === OrderState.Received,
    );
    await startPreparing(shop.scope).run({
        input: { ...askedBy(owner), orderId },
    });
    return orderId;
}

async function readyOrder(way: WayToPay): Promise<string> {
    const orderId = await preparedOrder(way);
    await makeReady(shop.scope).run({ input: { ...askedBy(owner), orderId } });
    return orderId;
}

const HALF_READY = [
    [
        'after the fulfilment was made',
        async (orderId: string) => {
            await holdAgain(orderId);
            await forgetOnOrder(orderId);
            await unlink(orderId);
        },
    ],
    [
        'before the order knows the fulfilment',
        async (orderId: string) => {
            await holdAgain(orderId);
            await forgetOnOrder(orderId);
        },
    ],
    ['before the stock is taken', holdAgain],
] as const;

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

describe('a ready order whose stock changed meanwhile', () => {
    async function readyOf(stock: number | undefined) {
        const changed = await shop.newDish({ priceCents: 1950, stock });
        const { orderId } = await shop.order(
            { dishes: [{ dishId: changed.id }] },
            WayToPay.Cash,
        );
        for (const step of [startPreparing, makeReady]) {
            await step(shop.scope).run({
                input: { ...askedBy(owner), orderId },
            });
        }
        return { changed, orderId };
    }

    async function expectCancelled(orderId: string): Promise<void> {
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
        expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
    }

    it('has counted, uncounted and added dishes in one fulfilment', async () => {
        const [counted, uncounted, added] = await Promise.all([
            shop.newDish({ priceCents: 1950, stock: STOCK }),
            shop.newDish({ priceCents: 1950 }),
            shop.newDish({ priceCents: 1950 }),
        ]);
        const { orderId } = await shop.order(
            { dishes: [{ dishId: counted.id }, { dishId: uncounted.id }] },
            WayToPay.Cash,
        );
        await changeDishes(shop, owner, orderId, {
            newDishes: [{ choices: [], dishId: added.id, pieces: 1 }],
        });
        for (const step of [startPreparing, makeReady]) {
            await step(shop.scope).run({
                input: { ...askedBy(owner), orderId },
            });
        }
        expect(await readFulfillments(orderId)).toHaveLength(1);
        await expectCancelled(orderId);
    });

    async function count(
        variantId: string,
        seen: number | null,
        stock: number | null,
    ): Promise<void> {
        await writeStock(shop.scope).run({
            input: {
                wishes: [{ name: 'Verzonnen gerecht', seen, stock, variantId }],
            },
        });
    }

    async function raisedAndReady(orderId: string): Promise<void> {
        const { lines } = await readOrder(shop.scope, orderId);
        await changeDishes(shop, owner, orderId, {
            lines: lines.map(({ id }) => ({ lineId: id, pieces: 2 })),
        });
        for (const step of [startPreparing, makeReady]) {
            await step(shop.scope).run({
                input: { ...askedBy(owner), orderId },
            });
        }
        expect(await shop.readState(orderId)).toBe(OrderState.Ready);
    }

    async function levelOf(variantId: string) {
        const [item] = (
            await readVariantStock(shop.scope, [variantId])
        ).values();
        return { held: item?.held, stock: item?.stock };
    }

    it('is ready when a dish lost its number and got a piece more', async () => {
        const { id, variantId } = await shop.newDish({
            priceCents: 1950,
            stock: 5,
        });
        const { orderId } = await shop.order(
            { dishes: [{ dishId: id }] },
            WayToPay.Cash,
        );
        await count(variantId, 5, null);
        await raisedAndReady(orderId);
        expect(await levelOf(variantId)).toEqual({ held: 0, stock: 3 });
        await expectCancelled(orderId);
        expect(await levelOf(variantId)).toEqual({ held: 0, stock: 5 });
    });

    it('is ready when a dish got a number and then a piece more', async () => {
        const { id, variantId } = await shop.newDish({ priceCents: 1950 });
        const { orderId } = await shop.order(
            { dishes: [{ dishId: id }] },
            WayToPay.Cash,
        );
        await count(variantId, null, 5);
        await raisedAndReady(orderId);
        expect(await levelOf(variantId)).toEqual({ held: 0, stock: 3 });
        await expectCancelled(orderId);
        expect(await levelOf(variantId)).toEqual({ held: 0, stock: 5 });
    });

    it('is cancelled when the number was set below zero', async () => {
        const { changed, orderId } = await readyOf(1);
        const [item] = (
            await readStockItems(shop.scope, [changed.variantId])
        ).values();
        await shop.scope
            .resolve(Modules.INVENTORY)
            .adjustInventory(item?.itemId ?? '', item?.locationId ?? '', -3);
        await expectCancelled(orderId);
    });

    it('is cancelled when its dish is counted since then', async () => {
        const { changed, orderId } = await readyOf(undefined);
        await count(changed.variantId, null, 5);
        await expectCancelled(orderId);
        const items = await readStockItems(shop.scope, [changed.variantId]);
        const free = await readFreePieces(shop.scope, [...items.values()]);
        expect([...free.values()]).toEqual([5]);
    });
});

describe('a step back from ready that stops halfway', () => {
    it.each(STOPS)('is finished when it stops %s', async (_name, stop) => {
        const before = await readStock(shop.scope);
        const orderId = await readyOrder(WayToPay.Cash);
        const used = await readStock(shop.scope);
        const { actor } = askedBy(owner);
        await onlyStep(shop.scope).run({
            input: {
                actor,
                from: OrderState.Ready,
                kind: StepKind.Correction,
                orderId,
                to: OrderState.Preparing,
            },
        });
        await stop(orderId);
        await repairTwice(orderId);
        expect(await shop.readState(orderId)).toBe(OrderState.Preparing);
        expect(await readStock(shop.scope)).toEqual(used);
        expect(await readStepBack(orderId)).toEqual({
            fulfillments: [],
            notes: [NOTE],
            people: [owner.staffId],
        });
        await makeReady(shop.scope).run({
            input: { ...askedBy(owner), orderId },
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

    it('leaves the fulfilment of a later ready alone', async () => {
        const orderId = await readyOrder(WayToPay.Cash);
        const { actor } = askedBy(owner);
        await onlyStep(shop.scope).run({
            input: {
                actor,
                from: OrderState.Ready,
                kind: StepKind.Correction,
                orderId,
                to: OrderState.Preparing,
            },
        });
        await repairTwice(orderId);
        const items = await shop.readItems(orderId);
        await createOrderFulfillmentWorkflow(shop.scope).run({
            input: {
                items: items.map(({ id, quantity }) => ({
                    id,
                    quantity,
                })),
                no_notification: true,
                order_id: orderId,
            },
        });
        const made = await readFulfillments(orderId);
        await repairTwice(orderId);
        expect(made).toHaveLength(1);
        expect(await readFulfillments(orderId)).toEqual(made);
    });
});

const Fulfillments = z.array(
    z.object({
        canceled_at: z.coerce.date().nullable(),
        delivered_at: z.coerce.date().nullable(),
        id: z.string(),
    }),
);

async function readFulfillments(orderId: string) {
    const items = await shop.readItems(orderId);
    const { data } = await shop.scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'fulfillment',
            fields: ['canceled_at', 'delivered_at', 'id'],
            filters: { items: { line_item_id: items.map(({ id }) => id) } },
        });
    return Fulfillments.parse(data).filter(({ canceled_at }) => !canceled_at);
}

describe('a ready that stops halfway', () => {
    async function expectWhole(orderId: string, used: number[]) {
        expect(await shop.readState(orderId)).toBe(OrderState.Ready);
        expect(await readStock(shop.scope)).toEqual(used);
        expect(await readFulfillments(orderId)).toHaveLength(1);
        expect(
            await readMessages(shop, orderId, MessageKind.OrderReady),
        ).toHaveLength(1);
    }

    async function expectCancelledTo(orderId: string, before: number[]) {
        await startCancel(shop.scope, {
            ...askedBy(owner),
            cause: CancelCause.Staff,
            orderId,
            reason: '',
        });
        expect(await readStock(shop.scope)).toEqual(before);
    }

    it('is finished when it stops right after its state', async () => {
        const before = await readStock(shop.scope);
        const orderId = await preparedOrder(WayToPay.Cash);
        const held = await readStock(shop.scope);
        await onlyStep(shop.scope).run({
            input: {
                actor: owner,
                from: OrderState.Preparing,
                kind: StepKind.Forward,
                orderId,
                to: OrderState.Ready,
            },
        });
        await repairTwice(orderId);
        await expectWhole(orderId, held);
        await expectCancelledTo(orderId, before);
    });

    it.each(HALF_READY)('is finished when it stops %s', async (_name, stop) => {
        const before = await readStock(shop.scope);
        const orderId = await readyOrder(WayToPay.Cash);
        const used = await readStock(shop.scope);
        await stop(orderId);
        await repairTwice(orderId);
        await expectWhole(orderId, used);
        await expectCancelledTo(orderId, before);
    });

    it.each(HALF_READY)('is handed over at once, %s', async (_name, stop) => {
        const orderId = await readyOrder(WayToPay.Cash);
        const used = await readStock(shop.scope);
        await stop(orderId);
        await handOver(shop.scope, { ...askedBy(owner), orderId });
        expect(await shop.readState(orderId)).toBe(OrderState.PickedUp);
        expect(await readStock(shop.scope)).toEqual(used);
        expect(await readFulfillments(orderId)).toHaveLength(1);
        expect(await shop.checkMoney(orderId)).toMatchObject({ openCents: 0 });
    });

    it('is finished by the same button, that then says it is done', async () => {
        const orderId = await readyOrder(WayToPay.Cash);
        const used = await readStock(shop.scope);
        await holdAgain(orderId);
        expect(
            await problemOf(
                makeReady(shop.scope).run({
                    input: { ...askedBy(owner), orderId },
                }),
            ),
        ).toMatchObject({ code: ProblemCode.AlreadyDone });
        await expectWhole(orderId, used);
    });
});

describe('a step back from picked up that stops halfway', () => {
    it('is finished: cash, place and fulfilment', async () => {
        const orderId = await readyOrder(WayToPay.Cash);
        await handOver(shop.scope, { ...askedBy(owner), orderId });
        await onlyStep(shop.scope).run({
            input: {
                actor: owner,
                from: OrderState.PickedUp,
                kind: StepKind.Correction,
                orderId,
                to: OrderState.Ready,
            },
        });
        await repairTwice(orderId);
        const cash = await shop.scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listCashPayments({ order_id: orderId });
        expect(cash).toHaveLength(1);
        expect(cash[0]).toMatchObject({
            taken_back_at: expect.any(Date) as unknown,
            taken_back_by: owner.staffId,
            taken_back_reason: NOTE,
        });
        const [fulfillment] = await readFulfillments(orderId);
        expect(fulfillment?.delivered_at).toBeNull();
        expect((await readStepBack(orderId)).people).toEqual([owner.staffId]);
        await handOver(shop.scope, { ...askedBy(owner), orderId });
        expect(await shop.checkMoney(orderId)).toMatchObject({ openCents: 0 });
    });
});

describe('a cancel that began on a half step back from picked up', () => {
    it.each([WayToPay.Online, WayToPay.Cash])(
        'ends at zero, %s',
        async (way) => {
            const before = await readStock(shop.scope);
            const orderId = await readyOrder(way);
            await handOver(shop.scope, { ...askedBy(owner), orderId });
            await onlyStep(shop.scope).run({
                input: {
                    actor: owner,
                    from: OrderState.PickedUp,
                    kind: StepKind.Correction,
                    orderId,
                    to: OrderState.Ready,
                },
            });
            await requestCancel(shop.scope).run({ input: { orderId } });
            for (let turn = 0; turn < 2; turn += 1) {
                await letTimePass(shop, orderId, 2);
                await syncPayments(shop.scope);
            }
            expect(await shop.readState(orderId)).toBe(OrderState.Cancelled);
            expect(await readStock(shop.scope)).toEqual(before);
            const { backCents, openCents, paidCents } =
                await shop.checkMoney(orderId);
            expect([openCents, backCents]).toEqual([0, paidCents]);
        },
    );
});

describe('a step that stops before its log line', () => {
    const takeSteps = {
        [OrderState.Preparing]: () => preparedOrder(WayToPay.Cash),
        [OrderState.PickedUp]: async () => {
            const orderId = await readyOrder(WayToPay.Cash);
            await handOver(shop.scope, { ...askedBy(owner), orderId });
            return orderId;
        },
        [OrderState.NotPickedUp]: async () => {
            const orderId = await readyOrder(WayToPay.Cash);
            await shop.scope
                .resolve(ContainerRegistrationKeys.PG_CONNECTION)
                .raw(
                    `update "pickup_booking" set
                        "starts_at" = now() - interval '2 hours',
                        "ends_at" = now() - interval '1 hour'
                    where "order_id" = ?`,
                    [orderId],
                );
            await notPickedUp(shop.scope, { ...askedBy(owner), orderId });
            return orderId;
        },
    };

    async function loseLines(ids: readonly string[]): Promise<void> {
        await shop.scope
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)
            .transaction(async (database) => {
                await database.raw(
                    "set local session_replication_role = 'replica'",
                );
                await database('action_log').whereIn('id', ids).delete();
            });
    }

    async function readLines(orderId: string, to: OrderState) {
        const lines = await shop.scope
            .resolve<StaffService>(STAFF_MODULE)
            .listActionLogs({
                action: StaffAction.OrderStep,
                subject: orderId,
            });
        return lines.filter(({ details }) => details?.to === to);
    }

    it.each([
        OrderState.Preparing,
        OrderState.PickedUp,
        OrderState.NotPickedUp,
    ] as const)('gets the line of %s once', async (state) => {
        const orderId = await takeSteps[state]();
        const written = await readLines(orderId, state);
        expect(written).toHaveLength(1);
        await loseLines(written.map(({ id }) => id));
        await repairTwice(orderId);
        const lines = await readLines(orderId, state);
        expect(lines.map(({ person }) => person)).toEqual([owner.staffId]);
        expect(await shop.readState(orderId)).toBe(state);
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
