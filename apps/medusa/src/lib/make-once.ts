import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import { ActionKey } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { SmallLock, underSmallLock } from './locks';

const HOUR_IN_SECONDS = 60 * 60;
const TAG = 'made-once';

const Kept = z.object({ answer: z.unknown() });

export const ACTION_KEY_HEADER = 'x-action-key';

export function scopedActionKey(scoped: string): string {
    return ActionKey.safeParse(scoped).success
        ? scoped
        : createHash('sha256').update(scoped).digest('hex');
}

export async function makeOnce<Answer>(
    scope: MedusaContainer,
    given: unknown,
    make: () => Promise<Answer>,
    keptSeconds = HOUR_IN_SECONDS,
): Promise<Answer> {
    const { data: actionKey } = ActionKey.safeParse(given);
    if (actionKey === undefined) {
        return make();
    }
    const cache = scope.resolve(Modules.CACHING);
    const key = `${TAG}:${actionKey}`;
    return underSmallLock(scope, SmallLock.made(actionKey), async () => {
        const kept = Kept.safeParse(await cache.get({ key }));
        if (kept.success) {
            return kept.data.answer as Answer;
        }
        const answer = await make();
        await cache
            .set({ data: { answer }, key, tags: [TAG], ttl: keptSeconds })
            .catch(captureError);
        return answer;
    });
}
