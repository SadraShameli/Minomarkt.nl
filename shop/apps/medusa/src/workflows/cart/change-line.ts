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

import { throwProblem } from '../../lib/problem.ts';
import { changeCartOnce, changeOf } from './change-cart.ts';
import { answersFrom, isSameDish, requireLines } from './check-line.ts';
import { type CartRow, readOpenCart, type ShopCart } from './read-cart.ts';

export function requireLooseLine(
    { lines }: Pick<ShopCart, 'lines'>,
    lineId: string,
): CartRow {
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
        const cart = await readOpenCart(container, cartId);
        const line = requireLooseLine(cart, lineId);
        const pieces = askedPieces ?? line.pieces;
        if (choices === undefined && pieces <= line.pieces) {
            return new StepResponse(
                changeOf(cartId, {
                    changed: { lineId, update: { quantity: pieces } },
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
        return new StepResponse(
            changeOf(cartId, {
                changed: {
                    lineId,
                    update: {
                        quantity: equal.reduce(
                            (sum, other) => sum + other.pieces,
                            accepted.pieces,
                        ),
                        unit_price: toEuros(accepted.pieceCents),
                    },
                },
                removedIds: equal.map(({ id }) => id),
                rewritten: [
                    {
                        data: { metadata: { choices: accepted.choices } },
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
        const lineId = changeCartOnce(input, () =>
            planChangedLine(input),
        );
        return new WorkflowResponse({ lineId });
    },
);
