import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    CartNotes,
    RestoreLineInput,
} from '@minomarkt/shared/shapes/cart';

import { withCartLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { answersFrom, requireLines } from './check-line.ts';
import { readOpenCart } from './read-cart.ts';
import { planLines, saveLines } from './save-lines.ts';
import { writeNotes } from './write-notes.ts';

type RestoredNotes = Pick<CartNotes, 'discountOrder' | 'removedLines'>;

export function notesAfterRestoring(
    { discountOrder, removedLines }: RestoredNotes,
    removedKey: string,
): RestoredNotes {
    const removed = removedLines.find(({ key }) => key === removedKey);
    return {
        discountOrder: [
            ...new Set([...(removed?.coupons ?? []), ...discountOrder]),
        ],
        removedLines: removedLines.filter(({ key }) => key !== removedKey),
    };
}

const planRestoredLine = createStep(
    'plan-restored-line',
    async ({ cartId, removedKey }: RestoreLineInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const removed = cart.notes.removedLines.find(
            ({ key }) => key === removedKey,
        );
        if (removed === undefined) {
            return throwProblem(ProblemCode.LineGone, {});
        }
        const lines = await requireLines(
            container,
            cart,
            removed.lines.map((line) => ({
                ...line,
                choices: answersFrom(line.choices),
            })),
        );
        return new StepResponse({
            lines: planLines(cart, lines, removed.position),
            notes: notesAfterRestoring(cart.notes, removedKey),
        });
    },
);

export const restoreLine = createWorkflow(
    'restore-line',
    (input: WorkflowData<RestoreLineInput>) => {
        const lineId = withCartLock(input.cartId, () => {
            const plan = planRestoredLine(input);
            writeNotes(
                transform({ input, plan }, (data) => ({
                    cartId: data.input.cartId,
                    notes: data.plan.notes,
                })),
            );
            return saveLines(plan.lines);
        });
        return new WorkflowResponse({ lineId });
    },
);
