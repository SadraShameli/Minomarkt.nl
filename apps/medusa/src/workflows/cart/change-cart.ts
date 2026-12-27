import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    addToCartWorkflow,
    deleteLineItemsStep,
    refreshCartItemsWorkflow,
    updateCartsStep,
    updateLineItemInCartWorkflow,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { CartNotes, HandledAction } from '@minomarkt/shared/shapes/cart';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCartLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

import { CHECKED_LINES } from '../hooks/cart-lines.ts';
import { laterEndOfCart, readCartStay } from './cart-end.ts';
import { CHECKED_COUPONS } from './check-coupon.ts';
import { type AcceptedLine, isSameDish } from './check-line.ts';
import { LineNotes, NEW_NOTES, type ShopCart } from './read-cart.ts';
import { changeNotes, readNotes, writeNotes } from './write-notes.ts';

const MOST_REMEMBERED = 50;
const { keptUntil: _, ...EMPTIED_NOTES } = NEW_NOTES;

const StoredLines = z.array(
    z.object({
        id: z.string(),
        cart_id: z.string(),
        quantity: z.number(),
        unit_price: z.coerce.number(),
        metadata: LineNotes.pick({ choices: true, position: true }),
    }),
);

const PlacedLines = z.array(
    z.object({
        id: z.string(),
        metadata: z.object({ position: z.number().optional() }).nullish(),
    }),
);

export interface CartContact {
    customer_id?: string;
    email?: string | null;
    shipping_address?: {
        first_name?: string;
        id: string;
        last_name?: string;
        phone?: string;
    };
}

export interface RewrittenLine {
    readonly data: {
        readonly cart_id?: string;
        readonly metadata?: Partial<Pick<LineNotes, 'choices' | 'position'>>;
        readonly quantity?: number;
        readonly unit_price?: number | string;
    };
    readonly lineId: string;
}

export interface CartChange {
    readonly added: readonly {
        readonly metadata: LineNotes;
        readonly pieces: number;
        readonly unitPrice: string;
        readonly variantId: string;
    }[];
    readonly answer: string | null;
    readonly cartId: string;
    readonly changed: {
        readonly lineId: string;
        readonly update: {
            readonly quantity: number;
            readonly unit_price?: string;
        };
    } | null;
    readonly contact: CartContact;
    readonly emptiedCartId: string | null;
    readonly rewritten: readonly RewrittenLine[];
    readonly notes: Partial<CartNotes>;
    readonly refresh: {
        readonly newVat: boolean;
        readonly promoCodes: readonly string[] | null;
    } | null;
    readonly removedIds: readonly string[];
}

export interface KeyedAction {
    readonly cartId: string;
    readonly key: string;
}

export const REFRESH = { newVat: false, promoCodes: null } as const;

export function changeOf(
    cartId: string,
    change: Partial<Omit<CartChange, 'cartId'>>,
): CartChange {
    return {
        added: [],
        answer: null,
        cartId,
        changed: null,
        contact: {},
        emptiedCartId: null,
        rewritten: [],
        notes: {},
        refresh: null,
        removedIds: [],
        ...change,
    };
}

export function nextPosition({
    lines,
    notes,
}: Pick<ShopCart, 'lines' | 'notes'>): number {
    const taken = [
        ...lines,
        ...notes.removedLines.flatMap((removed) => removed.lines),
    ].map(({ position }) => position);
    return Math.max(-1, ...taken) + 1;
}

export function addingLines(
    cart: ShopCart,
    lines: readonly AcceptedLine[],
    positionOf: (index: number) => number,
): Pick<CartChange, 'added' | 'changed'> {
    const [first] = lines;
    const same =
        first && lines.length === 1
            ? cart.lines.find((line) => isSameDish(line, first))
            : undefined;
    if (first && same) {
        return {
            added: [],
            changed: {
                lineId: same.id,
                update: { quantity: same.pieces + first.pieces },
            },
        };
    }
    return {
        added: lines.map((line, index) => ({
            metadata: {
                choices: line.choices,
                package: line.package,
                position: positionOf(index),
            },
            pieces: line.pieces,
            unitPrice: toEuros(line.pieceCents),
            variantId: line.variantId,
        })),
        changed: null,
    };
}

export function rememberAction(
    handled: readonly HandledAction[],
    { answer, key }: HandledAction,
): HandledAction[] {
    return [...handled, { answer, key }].slice(-MOST_REMEMBERED);
}

const findEarlierAnswer = createStep(
    'find-earlier-answer',
    async ({ cartId, key }: KeyedAction, { container }) => {
        const { handledActions } = await readNotes(container, cartId);
        const earlier = handledActions.find((action) => action.key === key);
        return new StepResponse({ answer: earlier?.answer ?? null });
    },
);

async function updateLines(
    scope: MedusaContainer,
    lines: readonly RewrittenLine[],
): Promise<void> {
    await scope.resolve(Modules.CART).updateLineItems(
        lines.map(({ data, lineId }) => ({
            data,
            selector: { id: lineId },
        })),
    );
}

const rewriteLines = createStep(
    'rewrite-lines',
    async (lines: RewrittenLine[], { container }) => {
        const before = StoredLines.parse(
            await container.resolve(Modules.CART).listLineItems(
                { id: lines.map(({ lineId }) => lineId) },
                {
                    select: [
                        'id',
                        'cart_id',
                        'quantity',
                        'unit_price',
                        'metadata',
                    ],
                },
            ),
        );
        await updateLines(container, lines);
        return new StepResponse(
            undefined,
            before.map(({ id, ...data }): RewrittenLine => ({
                data,
                lineId: id,
            })),
        );
    },
    async (before, { container }) => {
        if (before) {
            await updateLines(container, before);
        }
    },
);

async function readLaterEnd(
    scope: MedusaContainer,
    cartId: string,
): Promise<Moment> {
    const [stay, days] = await Promise.all([
        readCartStay(scope, cartId),
        readSettings(SettingGroup.Ordering),
    ]);
    return stay === null
        ? throwProblem(ProblemCode.NotFound, {})
        : laterEndOfCart(stay, days, new Date());
}

async function findLineAt(
    scope: MedusaContainer,
    cartId: string,
    position: number | undefined,
): Promise<string | undefined> {
    if (position === undefined) {
        return undefined;
    }
    const lines = PlacedLines.parse(
        await scope
            .resolve(Modules.CART)
            .listLineItems({ cart_id: cartId }, { select: ['id', 'metadata'] }),
    );
    return lines.find(({ metadata }) => metadata?.position === position)?.id;
}

const rememberAnswer = createStep(
    'remember-answer',
    async (
        { change, key }: { change: CartChange; key: string },
        { container },
    ) => {
        const { added, cartId, changed } = change;
        const [saved, { handledActions }, keptUntil] = await Promise.all([
            change.answer ??
                changed?.lineId ??
                findLineAt(container, cartId, added[0]?.metadata.position),
            readNotes(container, cartId),
            readLaterEnd(container, cartId),
        ]);
        const answer = saved ?? throwProblem(ProblemCode.LineGone, {});
        const before = await changeNotes(container, {
            cartId,
            notes: {
                handledActions: rememberAction(handledActions, {
                    answer,
                    key,
                }),
                keptUntil,
            },
        });
        return new StepResponse(answer, before);
    },
    async (before, { container }) => {
        if (before) {
            await changeNotes(container, before);
        }
    },
);

function saveChange(change: WorkflowData<CartChange> | undefined): void {
    const whenChange = (
        name: string,
        condition: (change: CartChange) => boolean,
        steps: () => void,
    ): void => {
        when(
            name,
            { change },
            (data) => data.change !== undefined && condition(data.change),
        ).then(steps);
    };
    const partOf = <Part>(
        read: (change: CartChange) => Part,
    ): WorkflowData<Part> =>
        transform({ change }, (data) => read(data.change as CartChange));

    whenChange(
        'the-notes-change',
        ({ notes }) => Object.keys(notes).length > 0,
        () => {
            writeNotes(partOf(({ cartId, notes }) => ({ cartId, notes })));
        },
    );
    whenChange(
        'the-contact-changes',
        ({ contact }) => Object.keys(contact).length > 0,
        () => {
            updateCartsStep(
                partOf(({ cartId, contact }) => [{ id: cartId, ...contact }]),
            );
        },
    );
    whenChange(
        'another-cart-is-emptied',
        ({ emptiedCartId }) => emptiedCartId !== null,
        () => {
            writeNotes(
                partOf(({ emptiedCartId }) => ({
                    cartId: emptiedCartId ?? '',
                    notes: EMPTIED_NOTES,
                })),
            ).config({ name: 'empty-notes' });
        },
    );
    whenChange(
        'lines-are-rewritten',
        ({ rewritten }) => rewritten.length > 0,
        () => {
            rewriteLines(partOf(({ rewritten }) => [...rewritten]));
        },
    );
    whenChange(
        'lines-are-removed',
        ({ removedIds }) => removedIds.length > 0,
        () => {
            deleteLineItemsStep(partOf(({ removedIds }) => [...removedIds]));
        },
    );
    whenChange(
        'a-line-is-changed',
        ({ changed }) => changed !== null,
        () => {
            updateLineItemInCartWorkflow.runAsStep({
                input: partOf(({ cartId, changed }) => ({
                    additional_data: CHECKED_LINES,
                    cart_id: cartId,
                    item_id: changed?.lineId ?? '',
                    update: { ...changed?.update },
                })),
            });
        },
    );
    whenChange(
        'lines-are-added',
        ({ added }) => added.length > 0,
        () => {
            addToCartWorkflow.runAsStep({
                input: partOf(({ added, cartId }) => ({
                    additional_data: CHECKED_LINES,
                    cart_id: cartId,
                    items: added.map((line) => ({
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
    whenChange(
        'the-amounts-are-made-again',
        ({ refresh }) => refresh !== null,
        () => {
            refreshCartItemsWorkflow.runAsStep({
                input: partOf(({ cartId, refresh }) => ({
                    cart_id: cartId,
                    force_refresh: refresh?.newVat ?? false,
                    ...(refresh?.promoCodes && {
                        additional_data: CHECKED_COUPONS,
                        promo_codes: [...refresh.promoCodes],
                    }),
                })),
            });
        },
    );
}

export function answerOnce(
    action: WorkflowData<KeyedAction>,
    plan: () => WorkflowData<CartChange>,
): WorkflowData<string> {
    const earlier = findEarlierAnswer(
        transform({ action }, (data) => ({
            cartId: data.action.cartId,
            key: data.action.key,
        })),
    );
    const change = when(
        'the-key-is-new',
        { earlier },
        (data) => data.earlier.answer === null,
    ).then(plan);
    saveChange(change);
    const answer = when(
        'the-change-is-saved',
        { change },
        (data) => data.change !== undefined,
    ).then(() =>
        rememberAnswer(
            transform({ action, change }, (data) => ({
                change: data.change as CartChange,
                key: data.action.key,
            })),
        ),
    );
    return transform(
        { answer, earlier },
        (data) => data.earlier.answer ?? data.answer ?? '',
    );
}

export function changeCartOnce(
    action: WorkflowData<KeyedAction>,
    plan: () => WorkflowData<CartChange>,
): WorkflowData<string> {
    return withCartLock(action.cartId, () => answerOnce(action, plan));
}
