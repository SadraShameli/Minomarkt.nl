import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    type DishStockOfOrder,
    freeDishStock,
    giveBackDishStock,
    type GiveBackDishStock,
    holdDishStock,
    type HoldDishStock,
    moveDishStock,
    type MoveDishStock,
    reportDishStock,
} from '../../../src/workflows/stock/dish-stock.ts';
import {
    DISH_VARIANT,
    itemOf,
    LINE,
    ORDER,
    PLACE,
    PretendStock,
} from './pretend-stock.ts';

const PHOTO = vi.hoisted(() => ({
    address: '/fotos/verzonnen.webp',
    alternativeText: '',
    id: 'photo_invented',
}));

const alerts = vi.hoisted(() => ({
    raised: [] as {
        kind: keyof typeof ALERT_VALUES;
        subject: unknown;
        values: object;
    }[],
}));

vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => ({ lowStockAt: 2 }),
}));

vi.mock('../../../src/workflows/messages/dish-photos.ts', () => ({
    readDishPhotos: async (_: unknown, ids: readonly string[]) =>
        new Map(ids.map((id) => [id, PHOTO])),
}));

vi.mock('../../../src/workflows/messages/raise-alert.ts', async () => {
    const { createStep, StepResponse } =
        await import('@medusajs/framework/workflows-sdk');
    const raise = createStep(
        'raise-pretend-alert',
        async (alert: (typeof alerts.raised)[number]) => {
            alerts.raised.push(alert);
            return new StepResponse(alert.kind, alert.kind);
        },
        async (kind) => {
            alerts.raised = alerts.raised.filter(
                (alert) => alert.kind !== kind,
            );
        },
    );
    return {
        raiseAlert: (kind: string, subject: unknown, values: unknown) =>
            raise({ kind, subject, values }),
    };
});

const fail = createStep('dish-stock-test-fail', async () => {
    throw new Error('Invented fault');
});

const hold = createWorkflow(
    'dish-stock-test-hold',
    (input: WorkflowData<HoldDishStock>) =>
        new WorkflowResponse(holdDishStock(input)),
);
const free = createWorkflow(
    'dish-stock-test-free',
    (input: WorkflowData<DishStockOfOrder>) =>
        new WorkflowResponse(freeDishStock(input)),
);
const giveBack = createWorkflow(
    'dish-stock-test-give-back',
    (input: WorkflowData<GiveBackDishStock>) =>
        new WorkflowResponse(giveBackDishStock(input)),
);
const report = createWorkflow(
    'dish-stock-test-report',
    (input: WorkflowData<DishStockOfOrder>) => {
        reportDishStock(input);
        return new WorkflowResponse(input.orderId);
    },
);
const move = createWorkflow(
    'dish-stock-test-move',
    (input: WorkflowData<MoveDishStock>) => {
        moveDishStock(input);
        return new WorkflowResponse(input.orderId);
    },
);
const moveAndFail = createWorkflow(
    'dish-stock-test-move-and-fail',
    (input: WorkflowData<MoveDishStock>) => {
        moveDishStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const holdAndFail = createWorkflow(
    'dish-stock-test-hold-and-fail',
    (input: WorkflowData<HoldDishStock>) => {
        holdDishStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const freeAndFail = createWorkflow(
    'dish-stock-test-free-and-fail',
    (input: WorkflowData<DishStockOfOrder>) => {
        freeDishStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const giveBackAndFail = createWorkflow(
    'dish-stock-test-give-back-and-fail',
    (input: WorkflowData<GiveBackDishStock>) => {
        giveBackDishStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);

const ORDER_INPUT: DishStockOfOrder = { orderId: ORDER };
const HOLD: HoldDishStock = { allowBackorder: false, orderId: ORDER };
const MOVE: MoveDishStock = {
    allowBackorder: false,
    before: [{ lineId: LINE, pieces: 2, variantId: DISH_VARIANT }],
    orderId: ORDER,
};
const REFUND: GiveBackDishStock = {
    key: 'refund_1',
    lines: [{ lineId: LINE, pieces: 1 }],
    orderId: ORDER,
};

let shop: PretendStock;

function numbers() {
    return {
        free: shop.free(DISH_VARIANT),
        stocked: shop.pieceCount(DISH_VARIANT),
    };
}

function expectWholeAlerts(): void {
    for (const { kind, values } of alerts.raised) {
        expect(
            ALERT_VALUES[kind].safeParse({ ...values, alert: kind }).success,
        ).toBe(true);
    }
}

beforeEach(() => {
    alerts.raised = [];
    shop = new PretendStock();
    shop.stock(DISH_VARIANT, 10);
});

describe('stock of dishes', () => {
    it('is freed and held again per line, each once', async () => {
        shop.reserveDish();
        await free(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        await hold(shop.scope).run({ input: HOLD });
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
        expect(shop.reservations).toHaveLength(1);
        expect(shop.reservations[0]).toMatchObject({ line_item_id: LINE });
    });

    it('is not held again after ready', async () => {
        shop.reserveDish();
        shop.fulfilDish();
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: 8, stocked: 8 });
        expect(shop.reservations).toEqual([]);
    });

    it('refuses without permission and goes below zero with it', async () => {
        shop.stock(DISH_VARIANT, 1);
        const error: unknown = await hold(shop.scope)
            .run({ input: HOLD })
            .catch((thrown: unknown) => thrown);
        expect(readProblem(error)?.code).toBe(ProblemCode.NotEnoughStock);
        expect(shop.reservations).toEqual([]);
        await hold(shop.scope).run({
            input: { ...HOLD, allowBackorder: true },
        });
        expect(numbers()).toEqual({ free: -1, stocked: 1 });
        expect(shop.reservations[0]).toMatchObject({ allow_backorder: true });
    });

    it('goes below zero for a dish whose owner allows it', async () => {
        shop.stock(DISH_VARIANT, 0);
        shop.allowsBackorder = true;
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: -2, stocked: 0 });
        expect(alerts.raised.map(({ kind }) => kind)).toEqual([
            AlertKind.StockBelow,
        ]);
        expect(alerts.raised[0]).toMatchObject({ values: { short: 2 } });
        expectWholeAlerts();
    });

    it('is given back once per refund, at most what was used', async () => {
        shop.reserveDish();
        await giveBack(shop.scope).run({ input: REFUND });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
        shop.fulfilDish();
        await giveBack(shop.scope).run({ input: REFUND });
        await giveBack(shop.scope).run({ input: REFUND });
        expect(numbers()).toEqual({ free: 9, stocked: 9 });
        await giveBack(shop.scope).run({
            input: {
                ...REFUND,
                key: 'refund_2',
                lines: [{ lineId: LINE, pieces: 5 }],
            },
        });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
    });

    it('is whole again when a refunded order is cancelled', async () => {
        shop.reserveDish();
        shop.fulfilDish();
        await giveBack(shop.scope).run({ input: REFUND });
        shop.cancelFulfilment();
        await free(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
    });

    it('is reported by the own limit of the dish', async () => {
        shop.lowAt = 8;
        shop.reserveDish();
        await report(shop.scope).run({ input: ORDER_INPUT });
        expect(alerts.raised.map(({ kind }) => kind)).toEqual([
            AlertKind.StockLow,
        ]);
    });

    it('is reported without what later orders took', async () => {
        shop.stock(DISH_VARIANT, 4);
        shop.reserveDish();
        const [own] = shop.reservations;
        await shop.createReservationItems({
            inventory_item_id: own?.inventory_item_id ?? '',
            line_item_id: 'ordli_later',
            location_id: own?.location_id ?? '',
            quantity: 2,
        });
        await report(shop.scope).run({ input: ORDER_INPUT });
        expect(alerts.raised.map(({ kind }) => kind)).toEqual([
            AlertKind.StockLow,
        ]);
        expect(alerts.raised[0]).toMatchObject({ values: { left: 2 } });
        expectWholeAlerts();
    });
});

describe('stock of a changed order', () => {
    async function codeAfter(pieces: number): Promise<string | undefined> {
        shop.pieces = pieces;
        const error: unknown = await move(shop.scope)
            .run({ input: MOVE })
            .catch((thrown: unknown) => thrown);
        return readProblem(error)?.code;
    }

    it('checks only what the order takes extra', async () => {
        shop.stock(DISH_VARIANT, 3);
        shop.reserveDish();
        expect(await codeAfter(4)).toBe(ProblemCode.NotEnoughStock);
        expect(numbers()).toEqual({ free: 1, stocked: 3 });
        expect(await codeAfter(3)).toBeUndefined();
        expect(numbers()).toEqual({ free: 0, stocked: 3 });
        expect(shop.reservations).toHaveLength(1);
    });

    it('becomes smaller, also far below zero', async () => {
        shop.stock(DISH_VARIANT, -3);
        shop.reserveDish();
        expect(await codeAfter(3)).toBe(ProblemCode.NotEnoughStock);
        expect(await codeAfter(1)).toBeUndefined();
        expect(numbers()).toEqual({ free: -4, stocked: -3 });
    });

    it('moves once, and asks for nothing extra the second time', async () => {
        shop.stock(DISH_VARIANT, 3);
        shop.reserveDish();
        expect(await codeAfter(3)).toBeUndefined();
        expect(await codeAfter(3)).toBeUndefined();
        expect(numbers()).toEqual({ free: 0, stocked: 3 });
        expect(shop.reservations).toHaveLength(1);
    });

    it('takes what was agreed, also when it is gone meanwhile', async () => {
        shop.stock(DISH_VARIANT, 2);
        shop.reserveDish();
        shop.pieces = 3;
        await move(shop.scope).run({
            input: { ...MOVE, allowBackorder: true },
        });
        expect(numbers()).toEqual({ free: -1, stocked: 2 });
    });

    it('moves to a line with other choices, also below zero', async () => {
        shop.stock(DISH_VARIANT, 0);
        await shop.createReservationItems({
            inventory_item_id: itemOf(DISH_VARIANT),
            line_item_id: 'ordli_old',
            location_id: PLACE,
            quantity: 2,
        });
        const before = [
            { lineId: 'ordli_old', pieces: 2, variantId: DISH_VARIANT },
        ];
        await expect(
            moveAndFail(shop.scope).run({ input: { ...MOVE, before } }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(shop.reservations).toMatchObject([
            { line_item_id: 'ordli_old', quantity: 2 },
        ]);
        await move(shop.scope).run({ input: { ...MOVE, before } });
        expect(numbers()).toEqual({ free: -2, stocked: 0 });
        expect(shop.reservations).toMatchObject([
            { line_item_id: LINE, quantity: 2 },
        ]);
    });
});

describe('undo', () => {
    it('gives back what was held, with its alert', async () => {
        shop.stock(DISH_VARIANT, 3);
        await expect(
            holdAndFail(shop.scope).run({ input: HOLD }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 3, stocked: 3 });
        expect(alerts.raised).toEqual([]);
    });

    it('holds again what was freed', async () => {
        shop.reserveDish();
        shop.fulfilDish();
        await giveBack(shop.scope).run({ input: REFUND });
        shop.cancelFulfilment();
        const before = numbers();
        await expect(
            freeAndFail(shop.scope).run({ input: ORDER_INPUT }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual(before);
    });

    it('takes back what a refund gave, so it can run again', async () => {
        shop.reserveDish();
        shop.fulfilDish();
        await expect(
            giveBackAndFail(shop.scope).run({ input: REFUND }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 8, stocked: 8 });
        await giveBack(shop.scope).run({ input: REFUND });
        expect(numbers()).toEqual({ free: 9, stocked: 9 });
    });
});
