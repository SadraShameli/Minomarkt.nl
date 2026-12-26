import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { deleteLineItemsWorkflow } from '@medusajs/medusa/core-flows';
import type {
    RemovedLine,
    RemoveLineInput,
} from '@minomarkt/shared/shapes/cart';

import { withCartLock } from '../../lib/locks.ts';
import { requireLooseLine } from './change-line.ts';
import { type CartRow, readOpenCart, type ShopCart } from './read-cart.ts';
import { writeNotes } from './write-notes.ts';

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
        lines: lines.map(({ choices, dishId, package: copy, pieces }) => ({
            choices,
            dishId,
            package: copy,
            pieces,
        })),
        position: Math.min(...lines.map(({ position }) => position)),
        removedAt: now.toISOString(),
    };
    return [...notes.removedLines, removed].slice(-MOST_REMOVED);
}

const planRemovedLine = createStep(
    'plan-removed-line',
    async ({ cartId, lineId }: RemoveLineInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const line = requireLooseLine(cart, lineId);
        return new StepResponse({
            cartId,
            notes: {
                removedLines: rememberRemoved(
                    cart,
                    line.id,
                    [line],
                    new Date(),
                ),
            },
        });
    },
);

export const removeLine = createWorkflow(
    'remove-line',
    (input: WorkflowData<RemoveLineInput>) => {
        withCartLock(input.cartId, () => {
            writeNotes(planRemovedLine(input));
            deleteLineItemsWorkflow.runAsStep({
                input: transform({ input }, (data) => ({
                    cart_id: data.input.cartId,
                    ids: [data.input.lineId],
                })),
            });
        });
        return new WorkflowResponse({ removedKey: input.lineId });
    },
);
