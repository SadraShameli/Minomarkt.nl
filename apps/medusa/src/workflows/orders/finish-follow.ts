import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import { findUnfollowedContacts, followContact } from './follow-contact.ts';
import { findUnfollowedMoves, followMove } from './follow-move.ts';

interface Unfollowed {
    readonly contacts: readonly string[];
    readonly moves: readonly string[];
}

export async function readUnfollowed(
    scope: MedusaContainer,
    orderId: string,
): Promise<Unfollowed> {
    const [contacts, moves] = await Promise.all([
        findUnfollowedContacts(scope, [orderId]),
        findUnfollowedMoves(scope, { order_id: orderId }),
    ]);
    return { contacts, moves };
}

export const finishFollowStep = createStep(
    { name: 'finish-follow', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const { contacts, moves } = await readUnfollowed(container, orderId);
        if (moves.length > 0) {
            await followMove(container).run({ input: { orderId } });
        }
        if (contacts.length > 0) {
            await followContact(container).run({ input: { orderId } });
        }
        return new StepResponse(contacts.length + moves.length);
    },
);
