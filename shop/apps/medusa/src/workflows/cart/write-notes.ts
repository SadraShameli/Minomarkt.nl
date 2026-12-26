import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { CartNotes } from '@minomarkt/shared/shapes/cart';
import { z } from 'zod';

import { NEW_NOTES } from './read-cart.ts';

export interface NotesChange {
    readonly cartId: string;
    readonly notes: Partial<CartNotes>;
}

const CartWithNotes = z.object({
    metadata: z.object({ shop: CartNotes.optional() }).nullable(),
});

const PartOfNotes = CartNotes.partial();

async function changeNotes(
    scope: MedusaContainer,
    { cartId, notes }: NotesChange,
): Promise<NotesChange> {
    const service = scope.resolve(Modules.CART);
    const { metadata } = CartWithNotes.parse(
        await service.retrieveCart(cartId, { select: ['id', 'metadata'] }),
    );
    const current = metadata?.shop ?? NEW_NOTES;
    await service.updateCarts(cartId, {
        metadata: { shop: { ...current, ...notes } },
    });
    return {
        cartId,
        notes: PartOfNotes.parse(
            Object.fromEntries(
                Object.entries(current).filter(([name]) => name in notes),
            ),
        ),
    };
}

export const writeNotes = createStep(
    'write-notes',
    async (change: NotesChange, { container }) =>
        new StepResponse(undefined, await changeNotes(container, change)),
    async (before, { container }) => {
        if (before) {
            await changeNotes(container, before);
        }
    },
);
