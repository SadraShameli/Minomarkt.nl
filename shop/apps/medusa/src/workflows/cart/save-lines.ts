import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    addToCartWorkflow,
    updateLineItemInCartWorkflow,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '../../lib/problem.ts';
import { CHECKED_LINES } from '../hooks/cart-lines.ts';
import { type AcceptedLine, isSameDish } from './check-line.ts';
import { type LineNotes, readCart, type ShopCart } from './read-cart.ts';

export interface PlannedLines {
    readonly added: readonly {
        readonly metadata: LineNotes;
        readonly pieces: number;
        readonly unitPrice: string;
        readonly variantId: string;
    }[];
    readonly cartId: string;
    readonly position: number;
    readonly raised: { readonly lineId: string; readonly pieces: number } | null;
}

export function nextPosition({
    lines,
    notes,
}: Pick<ShopCart, 'lines' | 'notes'>): number {
    return Math.max(
        0,
        ...lines.map(({ position }) => position + 1),
        ...notes.removedLines.map(
            (removed) => removed.position + removed.lines.length,
        ),
    );
}

export function planLines(
    cart: ShopCart,
    lines: readonly AcceptedLine[],
    firstPosition: number,
): PlannedLines {
    const [first] = lines;
    const same =
        first && lines.length === 1
            ? cart.lines.find((line) => isSameDish(line, first))
            : undefined;
    if (first && same) {
        return {
            added: [],
            cartId: cart.id,
            position: same.position,
            raised: { lineId: same.id, pieces: same.pieces + first.pieces },
        };
    }
    return {
        added: lines.map((line, index) => ({
            metadata: {
                choices: line.choices,
                package: line.package,
                position: firstPosition + index,
            },
            pieces: line.pieces,
            unitPrice: toEuros(line.pieceCents),
            variantId: line.variantId,
        })),
        cartId: cart.id,
        position: firstPosition,
        raised: null,
    };
}

const findLine = createStep(
    'find-line',
    async (
        { cartId, position }: Pick<PlannedLines, 'cartId' | 'position'>,
        { container },
    ) => {
        const { lines } = await readCart(container, cartId);
        const line = lines.find((candidate) => candidate.position === position);
        return new StepResponse(
            line?.id ?? throwProblem(ProblemCode.LineGone, {}),
        );
    },
);

export function saveLines(
    plan: WorkflowData<PlannedLines>,
): WorkflowData<string> {
    when('a-line-is-raised', { plan }, (data) => data.plan.raised !== null).then(
        () => {
            updateLineItemInCartWorkflow.runAsStep({
                input: transform({ plan }, (data) => ({
                    additional_data: CHECKED_LINES,
                    cart_id: data.plan.cartId,
                    item_id: data.plan.raised?.lineId ?? '',
                    update: { quantity: data.plan.raised?.pieces },
                })),
            });
        },
    );
    when('lines-are-added', { plan }, (data) => data.plan.added.length > 0).then(
        () => {
            addToCartWorkflow.runAsStep({
                input: transform({ plan }, (data) => ({
                    additional_data: CHECKED_LINES,
                    cart_id: data.plan.cartId,
                    items: data.plan.added.map((line) => ({
                        is_tax_inclusive: true,
                        metadata: line.metadata,
                        quantity: line.pieces,
                        unit_price: line.unitPrice,
                        variant_id: line.variantId,
                    })),
                })),
            });
        },
    );
    return findLine(
        transform({ plan }, (data) => ({
            cartId: data.plan.cartId,
            position: data.plan.position,
        })),
    );
}
