import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import type { StoppedWork } from '../payments/stopped-work.ts';
import { readUnfollowed } from './finish-follow.ts';
import { DAYS_TO_LOOK_BACK } from './finish-step.ts';
import {
    findUnfollowedContacts,
    readChangedContacts,
} from './follow-contact.ts';
import { findUnfollowedMoves } from './follow-move.ts';
import { finishStoppedWork } from './whole-order.ts';

async function find(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const [contacts, moves] = await Promise.all([
        findUnfollowedContacts(
            scope,
            await readChangedContacts(scope, settled),
        ),
        findUnfollowedMoves(scope, {
            updated_at: {
                $gte: subDays(new Date(), DAYS_TO_LOOK_BACK),
                $lte: settled,
            },
        }),
    ]);
    return [...new Set([...contacts, ...moves])];
}

async function finish(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const { contacts, moves } = await readUnfollowed(scope, orderId);
    if (contacts.length + moves.length > 0) {
        await finishStoppedWork(scope).run({ input: { orderId } });
    }
}

export const stoppedFollow: StoppedWork = { find, finish };
