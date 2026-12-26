import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    deleteLineItemsWorkflow,
    updateLineItemInCartWorkflow,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChangeLineInput } from '@minomarkt/shared/shapes/cart';
import type { LineChoices } from '@minomarkt/shared/shapes/choices';

import { withCartLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { CHECKED_LINES } from '../hooks/cart-lines.ts';
import { answersFrom, isSameDish, requireLines } from './check-line.ts';
import { type CartRow, readOpenCart, type ShopCart } from './read-cart.ts';

interface ChangedLine {
    readonly joinedIds: string[];
    readonly update: {
        readonly metadata?: { readonly choices: LineChoices };
        readonly quantity: number;
        readonly unit_price?: string;
    };
}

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
            const fewer: ChangedLine = {
                joinedIds: [],
                update: { quantity: pieces },
            };
            return new StepResponse(fewer);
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
        const joined = cart.lines.filter(
            (other) => other.id !== line.id && isSameDish(other, accepted),
        );
        const changed: ChangedLine = {
            joinedIds: joined.map(({ id }) => id),
            update: {
                metadata: { choices: accepted.choices },
                quantity: joined.reduce(
                    (sum, other) => sum + other.pieces,
                    accepted.pieces,
                ),
                unit_price: toEuros(accepted.pieceCents),
            },
        };
        return new StepResponse(changed);
    },
);

export const changeLine = createWorkflow(
    'change-line',
    (input: WorkflowData<ChangeLineInput>) => {
        withCartLock(input.cartId, () => {
            const changed = planChangedLine(input);
            when(
                'equal-lines-are-joined',
                { changed },
                (data) => data.changed.joinedIds.length > 0,
            ).then(() => {
                deleteLineItemsWorkflow.runAsStep({
                    input: transform({ changed, input }, (data) => ({
                        cart_id: data.input.cartId,
                        ids: data.changed.joinedIds,
                    })),
                });
            });
            updateLineItemInCartWorkflow.runAsStep({
                input: transform({ changed, input }, (data) => ({
                    additional_data: CHECKED_LINES,
                    cart_id: data.input.cartId,
                    item_id: data.input.lineId,
                    update: data.changed.update,
                })),
            });
        });
        return new WorkflowResponse({ lineId: input.lineId });
    },
);
