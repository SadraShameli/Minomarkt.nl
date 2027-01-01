import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChangeLineInput } from '@minomarkt/shared/shapes/cart';

import { throwProblem } from '~/lib/problem';

import { changeCartOnce, changeOf, REFRESH } from './change-cart';
import { answersFrom, isSameDish, requireLines } from './check-line';
import { readOpenSavedCart, type SavedRow } from './read-cart';

export function requireLooseLine<Row extends SavedRow>(
    { lines }: { readonly lines: readonly Row[] },
    lineId: string,
): Row {
    const line = lines.find(({ id }) => id === lineId);
    if (line === undefined) {
        return throwProblem(ProblemCode.LineGone, {});
    }
    return line.package === null
        ? line
        : throwProblem(ProblemCode.NotAllowed, {});
}

const planChangedLine = createStep(
    'plan-changed-line',
    async (
        { cartId, choices, lineId, pieces: askedPieces }: ChangeLineInput,
        { container },
    ) => {
        const cart = await readOpenSavedCart(container, cartId);
        const line = requireLooseLine(cart, lineId);
        const pieces = askedPieces ?? line.pieces;
        if (choices === undefined && pieces <= line.pieces) {
            return new StepResponse(
                changeOf(cartId, {
                    answer: lineId,
                    refresh: REFRESH,
                    rewritten: [{ data: { quantity: pieces }, lineId }],
                }),
            );
        }
        const [accepted] = await requireLines(
            container,
            cart,
            [
                {
                    choices: choices ?? answersFrom(line.choices),
                    dishId: line.dishId,
                    package: null,
                    pieces,
                },
            ],
            [line.id],
        );
        if (accepted === undefined) {
            return throwProblem(ProblemCode.LineGone, {});
        }
        const equal = cart.lines.filter(
            (other) => other.id !== line.id && isSameDish(other, accepted),
        );
        const update = {
            quantity: equal.reduce(
                (sum, other) => sum + other.pieces,
                accepted.pieces,
            ),
            unit_price: toEuros(accepted.pieceCents),
        };
        const metadata = { choices: accepted.choices };
        const isMore = accepted.pieces > line.pieces;
        return new StepResponse(
            changeOf(cartId, {
                answer: lineId,
                changed: isMore
                    ? { lineId, update, variantId: accepted.variantId }
                    : null,
                refresh: isMore ? null : REFRESH,
                removedIds: equal.map(({ id }) => id),
                rewritten: [
                    {
                        data: isMore ? { metadata } : { ...update, metadata },
                        lineId,
                    },
                ],
            }),
        );
    },
);

export const changeLine = createWorkflow(
    'change-line',
    (input: WorkflowData<ChangeLineInput>) => {
        const lineId = changeCartOnce(input, () => planChangedLine(input));
        return new WorkflowResponse({ lineId });
    },
);
