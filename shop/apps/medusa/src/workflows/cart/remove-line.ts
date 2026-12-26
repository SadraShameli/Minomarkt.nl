import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type {
    RemovedLine,
    RemoveLineInput,
} from '@minomarkt/shared/shapes/cart';

import {
    type CartChange,
    changeCartOnce,
    changeOf,
    REFRESH,
} from './change-cart.ts';
import { requireLooseLine } from './change-line.ts';
import { type CartRow, readOpenCart, type ShopCart } from './read-cart.ts';

const MOST_REMOVED = 50;

export function rememberRemoved(
    { notes }: Pick<ShopCart, 'notes'>,
    key: string,
    lines: readonly CartRow[],
    now: Date,
): RemovedLine[] {
    const removed: RemovedLine = {
        coupons: notes.discountOrder,
        key,
        lines: lines.map(
            ({ choices, dishId, package: copy, pieces, position }) => ({
                choices,
                dishId,
                package: copy,
                pieces,
                position,
            }),
        ),
        position: Math.min(...lines.map(({ position }) => position)),
        removedAt: now.toISOString(),
    };
    return [...notes.removedLines, removed].slice(-MOST_REMOVED);
}

export function removingLines(
    cart: ShopCart,
    key: string,
    lines: readonly CartRow[],
): CartChange {
    return changeOf(cart.id, {
        answer: key,
        notes: { removedLines: rememberRemoved(cart, key, lines, new Date()) },
        refresh: REFRESH,
        removedIds: lines.map(({ id }) => id),
    });
}

const planRemovedLine = createStep(
    'plan-removed-line',
    async ({ cartId, lineId }: RemoveLineInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const line = requireLooseLine(cart, lineId);
        return new StepResponse(removingLines(cart, line.id, [line]));
    },
);

export const removeLine = createWorkflow(
    'remove-line',
    (input: WorkflowData<RemoveLineInput>) => {
        const removedKey = changeCartOnce(input, () =>
            planRemovedLine(input),
        );
        return new WorkflowResponse({ removedKey });
    },
);
