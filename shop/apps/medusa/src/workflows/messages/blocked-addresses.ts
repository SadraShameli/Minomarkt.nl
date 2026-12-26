import type { MedusaContainer } from '@medusajs/framework/types';
import type { BlockReason } from '@minomarkt/shared/values/people';

import { personKeys } from '../../lib/person-key.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

interface Block {
    readonly at: Date;
    readonly email: string;
    readonly reason: BlockReason;
}

interface Release {
    readonly email: string;
    readonly releasedBy: string;
    readonly until: Date;
}

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
}

export async function addBlock(
    scope: MedusaContainer,
    { at, email, reason }: Block,
): Promise<void> {
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        return;
    }
    const people = peopleOf(scope);
    const known = await people.listBlockedAddresses({ email_key: emailKey });
    const isDone = known.some(
        ({ released_by, updated_at }) =>
            released_by === null || new Date(updated_at) > at,
    );
    if (!isDone) {
        await people.createBlockedAddresses({
            email_key: emailKey,
            reason,
            released_by: null,
            time: at,
        });
    }
}

export async function endBlocks(
    scope: MedusaContainer,
    { email, releasedBy, until }: Release,
): Promise<string[]> {
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        return [];
    }
    const people = peopleOf(scope);
    const blocks = await people.listBlockedAddresses({
        email_key: emailKey,
        released_by: null,
        time: { $lte: until },
    });
    const ids = blocks.map(({ id }) => id);
    await people.updateBlockedAddresses(
        ids.map((id) => ({ id, released_by: releasedBy })),
    );
    return ids;
}

export async function putBlocksBack(
    scope: MedusaContainer,
    ids: readonly string[],
): Promise<void> {
    await peopleOf(scope).updateBlockedAddresses(
        ids.map((id) => ({ id, released_by: null })),
    );
}
