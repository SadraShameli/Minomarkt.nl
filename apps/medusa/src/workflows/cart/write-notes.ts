import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

import { NEW_NOTES, StoredNotes } from './read-cart';

export interface NotesChange {
    readonly cartId: string;
    readonly notes: Partial<CartNotes>;
}

const CartWithNotes = z.object({
    metadata: z.object({ shop: StoredNotes.optional() }).nullable(),
});

const PartOfNotes = CartNotes.partial();

export async function readNotes(
    scope: MedusaContainer,
    cartId: string,
): Promise<CartNotes> {
    const [cart] = await scope
        .resolve(Modules.CART)
        .listCarts({ id: cartId }, { select: ['id', 'metadata'], take: 1 });
    return cart === undefined
        ? throwProblem(ProblemCode.NotFound, {})
        : (CartWithNotes.parse(cart).metadata?.shop ?? NEW_NOTES);
}

export async function changeNotes(
    scope: MedusaContainer,
    { cartId, notes }: NotesChange,
    known?: CartNotes,
): Promise<NotesChange> {
    const current = known ?? (await readNotes(scope, cartId));
    await scope.resolve(Modules.CART).updateCarts(cartId, {
        metadata: { shop: { ...current, ...notes } },
    });
    return {
        cartId,
        notes: PartOfNotes.parse(
            Object.fromEntries(
                Object.entries(current).filter(([name]) =>
                    Object.hasOwn(notes, name),
                ),
            ),
        ),
    };
}

export const writeNotes = createStep(
    'write-notes',
    async (change: NotesChange, { container }) =>
        new StepResponse(change.cartId, await changeNotes(container, change)),
    async (before, { container }) => {
        if (before) {
            await changeNotes(container, before);
        }
    },
);
