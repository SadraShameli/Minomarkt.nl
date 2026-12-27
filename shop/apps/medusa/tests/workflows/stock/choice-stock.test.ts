import {
    createStep,
    createWorkflow,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    freeChoiceStock,
    giveBackChoiceStock,
    type GiveBackChoiceStock,
    holdChoiceStock,
    type HoldChoiceStock,
    type OrderStock,
    useChoiceStock,
} from '../../../src/workflows/stock/choice-stock.ts';
import {
    mergeChanges,
    stockAlerts,
} from '../../../src/workflows/stock/report-stock.ts';
import {
    CHOICE,
    CHOICE_VARIANT,
    DISH,
    LINE,
    ORDER,
    PretendStock,
} from './pretend-stock.ts';

const PHOTO = vi.hoisted(() => ({
    address: '/fotos/verzonnen.webp',
    alternativeText: '',
    id: 'photo_invented',
}));

const alerts = vi.hoisted(() => ({
    raised: [] as { kind: string; subject: unknown; values: unknown }[],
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

const fail = createStep('choice-stock-test-fail', async () => {
    throw new Error('Invented fault');
});

const hold = createWorkflow(
    'choice-stock-test-hold',
    (input: WorkflowData<HoldChoiceStock>) =>
        new WorkflowResponse(holdChoiceStock(input)),
);
const use = createWorkflow(
    'choice-stock-test-use',
    (input: WorkflowData<OrderStock>) =>
        new WorkflowResponse(useChoiceStock(input)),
);
const free = createWorkflow(
    'choice-stock-test-free',
    (input: WorkflowData<OrderStock>) =>
        new WorkflowResponse(freeChoiceStock(input)),
);
const giveBack = createWorkflow(
    'choice-stock-test-give-back',
    (input: WorkflowData<GiveBackChoiceStock>) =>
        new WorkflowResponse(giveBackChoiceStock(input)),
);
const holdAndFail = createWorkflow(
    'choice-stock-test-hold-and-fail',
    (input: WorkflowData<HoldChoiceStock>) => {
        holdChoiceStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const useAndFail = createWorkflow(
    'choice-stock-test-use-and-fail',
    (input: WorkflowData<OrderStock>) => {
        useChoiceStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const freeAndFail = createWorkflow(
    'choice-stock-test-free-and-fail',
    (input: WorkflowData<OrderStock>) => {
        freeChoiceStock(input);
        fail();
        return new WorkflowResponse(input.orderId);
    },
);
const giveBackAndFail = createWorkflow(
    'choice-stock-test-give-back-and-fail',
    (input: WorkflowData<GiveBackChoiceStock>) => {
        giveBackChoiceStock(input);
        fail();
        return new WorkflowResponse(input.key);
    },
);

const ORDER_INPUT: OrderStock = { orderId: ORDER };
const HOLD: HoldChoiceStock = {
    allowBackorder: false,
    lines: null,
    orderId: ORDER,
};
const REFUND: GiveBackChoiceStock = {
    key: 'refund_1',
    lines: [{ choiceId: CHOICE, lineId: LINE, pieces: 1 }],
};

let shop: PretendStock;

function numbers() {
    return {
        free: shop.free(CHOICE_VARIANT),
        stocked: shop.pieceCount(CHOICE_VARIANT),
    };
}

beforeEach(() => {
    alerts.raised = [];
    shop = new PretendStock();
    shop.stock(CHOICE_VARIANT, 10);
});

describe('stock of choices', () => {
    it('is held once, also when the step runs twice', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
        expect(shop.reservations).toHaveLength(1);
        expect(shop.reservations[0]).toMatchObject({
            external_id: `${LINE}:${CHOICE}`,
            quantity: 2,
        });
        expect(shop.reservations[0]?.line_item_id).toBeUndefined();
    });

    it('goes down once at ready', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: 8, stocked: 8 });
    });

    it('comes back once, before and after ready', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await free(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        expect(shop.reservations).toEqual([]);
    });

    it('leaves the stock alone when its own row is not saved', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        const before = numbers();
        vi.spyOn(shop, 'softDeleteReservationItems').mockRejectedValueOnce(
            new Error('stopped'),
        );
        await expect(
            free(shop.scope).run({ input: ORDER_INPUT }),
        ).rejects.toThrow('stopped');
        expect(numbers()).toEqual(before);
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
    });

    it('is given back once per refund, at most what was used', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await giveBack(shop.scope).run({ input: REFUND });
        await giveBack(shop.scope).run({ input: REFUND });
        expect(numbers()).toEqual({ free: 9, stocked: 9 });
        await giveBack(shop.scope).run({
            input: {
                key: 'refund_2',
                lines: [{ choiceId: CHOICE, lineId: LINE, pieces: 5 }],
            },
        });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
    });

    it('keeps a refunded piece free after a step back', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await giveBack(shop.scope).run({ input: REFUND });
        await free(shop.scope).run({ input: ORDER_INPUT });
        await hold(shop.scope).run({ input: HOLD });
        expect(numbers()).toEqual({ free: 9, stocked: 10 });
        await use(shop.scope).run({ input: ORDER_INPUT });
        expect(numbers()).toEqual({ free: 9, stocked: 9 });
    });

    it('follows a changed order', async () => {
        await hold(shop.scope).run({ input: HOLD });
        const line = { choiceIds: [CHOICE], dishId: DISH, lineId: LINE };
        await hold(shop.scope).run({
            input: { ...HOLD, lines: [{ ...line, pieces: 5 }] },
        });
        expect(numbers()).toEqual({ free: 5, stocked: 10 });
        await hold(shop.scope).run({
            input: { ...HOLD, lines: [{ ...line, pieces: 0 }] },
        });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        await hold(shop.scope).run({ input: HOLD });
        await hold(shop.scope).run({ input: { ...HOLD, lines: [] } });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
        await hold(shop.scope).run({ input: HOLD });
        await hold(shop.scope).run({
            input: {
                ...HOLD,
                lines: [{ ...line, choiceIds: [], pieces: 2 }],
            },
        });
        expect(numbers()).toEqual({ free: 10, stocked: 10 });
    });

    it('refuses more than there is, and takes nothing', async () => {
        shop.stock(CHOICE_VARIANT, 1);
        const error: unknown = await hold(shop.scope)
            .run({ input: HOLD })
            .catch((thrown: unknown) => thrown);
        expect(readProblem(error)).toEqual({
            code: ProblemCode.NotEnoughStock,
            values: { item: { id: CHOICE, name: 'Knoflooksaus' }, left: 1 },
        });
        expect(numbers()).toEqual({ free: 1, stocked: 1 });
    });

    it('moves to another line below zero, but takes nothing extra', async () => {
        shop.stock(CHOICE_VARIANT, 1);
        await hold(shop.scope).run({
            input: { ...HOLD, allowBackorder: true },
        });
        const moved = (pieces: number) =>
            hold(shop.scope).run({
                input: {
                    ...HOLD,
                    lines: [
                        {
                            choiceIds: [CHOICE],
                            dishId: DISH,
                            lineId: 'ordli_other',
                            pieces,
                        },
                    ],
                },
            });
        await moved(2);
        expect(numbers()).toEqual({ free: -1, stocked: 1 });
        const error: unknown = await moved(3).catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.NotEnoughStock);
        expect(numbers()).toEqual({ free: -1, stocked: 1 });
    });

    it('goes below zero for a late payment and tells staff', async () => {
        shop.stock(CHOICE_VARIANT, 1);
        await hold(shop.scope).run({
            input: { ...HOLD, allowBackorder: true },
        });
        expect(numbers()).toEqual({ free: -1, stocked: 1 });
        expect(alerts.raised.map(({ kind }) => kind)).toEqual([
            AlertKind.StockOut,
            AlertKind.StockBelow,
        ]);
        expect(alerts.raised[1]).toMatchObject({
            subject: { event: ORDER, id: CHOICE_VARIANT, type: 'variant' },
            values: {
                dish: { id: DISH, name: 'Knoflooksaus', photo: PHOTO },
                number: '1201',
                orderId: ORDER,
                short: 1,
            },
        });
    });

    it('does nothing for a choice without a number', async () => {
        shop.stocked.clear();
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await free(shop.scope).run({ input: ORDER_INPUT });
        expect(shop.reservations).toEqual([]);
        expect(shop.stocked.size).toBe(0);
    });
});

describe('undo', () => {
    it('gives back what was held, with its alert', async () => {
        shop.stock(CHOICE_VARIANT, 3);
        await expect(
            holdAndFail(shop.scope).run({ input: HOLD }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 3, stocked: 3 });
        expect(shop.reservations).toEqual([]);
        expect(alerts.raised).toEqual([]);
    });

    it('keeps what an earlier run held', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await expect(
            holdAndFail(shop.scope).run({ input: HOLD }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
    });

    it('holds again what was used or freed', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await expect(
            useAndFail(shop.scope).run({ input: ORDER_INPUT }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
        await expect(
            freeAndFail(shop.scope).run({ input: ORDER_INPUT }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 8, stocked: 10 });
        expect(shop.reservations[0]).toMatchObject({ quantity: 2 });
    });

    it('takes back what a refund gave, so it can run again', async () => {
        await hold(shop.scope).run({ input: HOLD });
        await use(shop.scope).run({ input: ORDER_INPUT });
        await expect(
            giveBackAndFail(shop.scope).run({ input: REFUND }),
        ).rejects.toMatchObject({ message: 'Invented fault' });
        expect(numbers()).toEqual({ free: 8, stocked: 8 });
        await giveBack(shop.scope).run({ input: REFUND });
        expect(numbers()).toEqual({ free: 9, stocked: 9 });
    });
});

describe('stockAlerts', () => {
    it.each([
        [5, 3, null, []],
        [3, 2, null, [AlertKind.StockLow]],
        [2, 1, null, []],
        [5, 4, 4, [AlertKind.StockLow]],
        [1, 0, null, [AlertKind.StockOut]],
        [5, 0, null, [AlertKind.StockOut]],
        [1, -1, null, [AlertKind.StockOut, AlertKind.StockBelow]],
        [0, -1, null, [AlertKind.StockBelow]],
        [1, 3, null, []],
    ])('from %i to %i with own limit %s', (before, after, lowAt, kinds) => {
        expect(stockAlerts({ after, before, lowAt }, 2)).toEqual(kinds);
    });
});

describe('mergeChanges', () => {
    it('makes one change of two lines with the same dish', () => {
        const change = {
            dishId: DISH,
            lowAt: null,
            name: 'Testgerecht',
            variantId: CHOICE_VARIANT,
        };
        expect(
            mergeChanges([
                { ...change, after: -1, before: 1 },
                { ...change, after: -3, before: -1 },
            ]),
        ).toEqual([{ ...change, after: -3, before: 1 }]);
    });
});
