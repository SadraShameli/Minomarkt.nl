import type {
    ConfirmVariantInventoryWorkflowInputDTO,
    MedusaContainer,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    addToCartWorkflow,
    confirmVariantInventoryWorkflow,
    deleteLineItemsStep,
    refreshCartItemsWorkflow,
    updateCartsStep,
} from '@medusajs/medusa/core-flows';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartNotes, HandledAction } from '@minomarkt/shared/shapes/cart';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCartLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';
import { readSettings } from '~/modules/system/settings/read';

import { laterEndOfCart, readCartStay } from './cart-end';
import { type AcceptedLine, isSameDish } from './check-line';
import { LineNotes, NEW_NOTES, type SavedCart } from './read-cart';
import { changeNotes, readNotes, writeNotes } from './write-notes';

const MOST_REMEMBERED = 50;
const REFILL = 'reopen-';
const { keptUntil: _, ...EMPTIED_NOTES } = NEW_NOTES;

const FIELDS_OF_STOCK = [
    'id',
    'allow_backorder',
    'manage_inventory',
    'inventory_items.inventory_item_id',
    'inventory_items.required_quantity',
    'inventory_items.inventory.location_levels.location_id',
    'inventory_items.inventory.location_levels.raw_reserved_quantity',
    'inventory_items.inventory.location_levels.raw_stocked_quantity',
    'inventory_items.inventory.location_levels.reserved_quantity',
    'inventory_items.inventory.location_levels.stocked_quantity',
    'inventory_items.inventory.location_levels.stock_locations.id',
    'inventory_items.inventory.location_levels.stock_locations.name',
    'inventory_items.inventory.location_levels.stock_locations.sales_channels.id',
    'inventory_items.inventory.location_levels.stock_locations.sales_channels.name',
];

const CartWithChannel = z.object({ sales_channel_id: z.string() });

const VariantsWithStock = z.custom<
    ConfirmVariantInventoryWorkflowInputDTO['variants']
>(Array.isArray);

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
        readonly metadata: Omit<LineNotes, 'words'>;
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
        readonly variantId: string;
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
}: Pick<SavedCart, 'lines' | 'notes'>): number {
    const taken = [
        ...lines,
        ...notes.removedLines.flatMap((removed) => removed.lines),
    ].map(({ position }) => position);
    return Math.max(-1, ...taken) + 1;
}

export function addingLines(
    cart: Pick<SavedCart, 'lines'>,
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
                variantId: first.variantId,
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

export function refillKey(orderId: string): string {
    return `${REFILL}${orderId}`;
}

export function isRefill({ key }: HandledAction): boolean {
    return key.startsWith(REFILL);
}

export function rememberAction(
    handled: readonly HandledAction[],
    { answer, key }: HandledAction,
): HandledAction[] {
    const all = [...handled, { answer, key }];
    const recent = new Set(all.slice(-MOST_REMEMBERED));
    return all.filter((action) => recent.has(action) || isRefill(action));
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

const readStockToConfirm = createStep(
    'read-stock-to-confirm',
    async (
        { cartId, changed }: Pick<CartChange, 'cartId' | 'changed'>,
        { container },
    ) => {
        const query = container.resolve(ContainerRegistrationKeys.QUERY);
        const [{ data: carts }, { data: variants }] = await Promise.all([
            query.graph({
                entity: 'cart',
                fields: ['sales_channel_id'],
                filters: { id: cartId },
            }),
            query.graph({
                entity: 'product_variant',
                fields: FIELDS_OF_STOCK,
                filters: { id: changed?.variantId ?? '' },
            }),
        ]);
        const stock: ConfirmVariantInventoryWorkflowInputDTO = {
            items: [
                {
                    quantity: changed?.update.quantity ?? 0,
                    variant_id: changed?.variantId ?? '',
                },
            ],
            sales_channel_id: CartWithChannel.parse(carts[0]).sales_channel_id,
            variants: VariantsWithStock.parse(variants),
        };
        return new StepResponse(stock);
    },
);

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
            lines.map(({ lineId }) => lineId),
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
        const [saved, stay, days] = await Promise.all([
            change.answer ??
                changed?.lineId ??
                findLineAt(container, cartId, added[0]?.metadata.position),
            readCartStay(container, cartId),
            readSettings(SettingGroup.Ordering),
        ]);
        const answer = saved ?? throwProblem(ProblemCode.LineGone, {});
        const { notes, ...end } =
            stay ?? throwProblem(ProblemCode.NotFound, {});
        const before = await changeNotes(
            container,
            {
                cartId,
                notes: {
                    handledActions: rememberAction(notes.handledActions, {
                        answer,
                        key,
                    }),
                    keptUntil: laterEndOfCart(end, days, new Date()),
                },
            },
            notes,
        );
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
            confirmVariantInventoryWorkflow.runAsStep({
                input: readStockToConfirm(
                    partOf(({ cartId, changed }) => ({ cartId, changed })),
                ),
            });
            rewriteLines(
                partOf(({ changed }) =>
                    changed === null
                        ? []
                        : [{ data: changed.update, lineId: changed.lineId }],
                ),
            ).config({ name: 'rewrite-changed-line' });
        },
    );
    whenChange(
        'lines-are-added',
        ({ added }) => added.length > 0,
        () => {
            addToCartWorkflow.runAsStep({
                input: partOf(({ added, cartId }) => ({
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
        ({ changed, refresh }) => changed !== null || refresh !== null,
        () => {
            refreshCartItemsWorkflow.runAsStep({
                input: partOf(({ cartId, refresh }) => ({
                    cart_id: cartId,
                    force_refresh: refresh?.newVat ?? false,
                    skip_shipping_methods_refresh: true,
                    ...(refresh?.promoCodes && {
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
