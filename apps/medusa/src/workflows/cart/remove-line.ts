import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    CartNotes,
    RemovedLine,
    RemoveLineInput,
    RemovePackageInput,
    RestoreLineInput,
} from '@minomarkt/shared/shapes/cart';

import { throwProblem } from '~/lib/problem';

import {
    addingLines,
    type CartChange,
    changeCartOnce,
    changeOf,
    REFRESH,
} from './change-cart';
import { requireLooseLine } from './change-line';
import { answersFrom, requireLines } from './check-line';
import { equalCopies } from './package-lines';
import {
    type CartRow,
    readOpenCart,
    readOpenSavedCart,
    type ShopCart,
} from './read-cart';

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

function removingLines(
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
        const removedKey = changeCartOnce(input, () => planRemovedLine(input));
        return new WorkflowResponse({ removedKey });
    },
);

const planRemovedPackage = createStep(
    'plan-removed-package',
    async ({ cartId, packageKey }: RemovePackageInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const lines = equalCopies(cart, packageKey).flatMap(
            (copy) => copy.lines,
        );
        return new StepResponse(removingLines(cart, packageKey, lines));
    },
);

export const removePackage = createWorkflow(
    'remove-package',
    (input: WorkflowData<RemovePackageInput>) => {
        const removedKey = changeCartOnce(input, () =>
            planRemovedPackage(input),
        );
        return new WorkflowResponse({ removedKey });
    },
);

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
        const cart = await readOpenSavedCart(container, cartId);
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
        return new StepResponse(
            changeOf(cartId, {
                ...addingLines(
                    cart,
                    lines,
                    (index) =>
                        removed.lines[index]?.position ?? removed.position,
                ),
                notes: notesAfterRestoring(cart.notes, removedKey),
            }),
        );
    },
);

export const restoreLine = createWorkflow(
    'restore-line',
    (input: WorkflowData<RestoreLineInput>) => {
        const lineId = changeCartOnce(input, () => planRestoredLine(input));
        return new WorkflowResponse({ lineId });
    },
);
