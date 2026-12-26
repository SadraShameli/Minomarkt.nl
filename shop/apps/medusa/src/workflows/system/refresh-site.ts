import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { captureException } from '@sentry/bun';
import * as z from 'zod';

import { readEnvironment } from '../../environment.ts';
import { withRedis } from '../../lib/redis.ts';
import { actorOf } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';

const LONGEST_ANSWER_MS = 5000;
const CACHE_START = 'mc:';
const KEYS_PER_TURN = '500';

const NO_CACHE = [
    'claim-orders:',
    'content-code:',
    'content-handle:',
    'order-pass',
    `${LimitName.ReorderClick}:`,
].map((start) => `${CACHE_START}${start}`);

const Scanned = z.tuple([z.coerce.string(), z.array(z.string())]);

export const CachePlace = {
    Shop: 'shop',
    Site: 'site',
} as const;

export type CachePlace = (typeof CachePlace)[keyof typeof CachePlace];

export interface RefreshSiteInput {
    readonly channel: Channel;
    readonly key: string;
    readonly person: StaffPerson;
}

export interface RefreshAnswer {
    readonly emptied: readonly CachePlace[];
    readonly unanswered: readonly CachePlace[];
}

async function emptySite(): Promise<void> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const answer = await fetch(new URL('/internal/refresh', SITE_URL), {
        body: JSON.stringify({ all: true }),
        headers: { 'content-type': 'application/json', 'x-site-key': SITE_KEY },
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site was not refreshed: ${answer.status}`);
    }
}

export function isCache(key: string): boolean {
    return (
        key.startsWith(CACHE_START) &&
        !NO_CACHE.some((start) => key.startsWith(start))
    );
}

function emptyShop(): Promise<void> {
    return withRedis(async (redis) => {
        let place = '0';
        do {
            const [next, keys] = Scanned.parse(
                await redis.send('SCAN', [
                    place,
                    'MATCH',
                    `${CACHE_START}*`,
                    'COUNT',
                    KEYS_PER_TURN,
                ]),
            );
            const caches = keys.filter(isCache);
            if (caches.length > 0) {
                await redis.send('UNLINK', caches);
            }
            place = next;
        } while (place !== '0');
    });
}

const emptyCachesStep = createStep('empty-caches', async () => {
    const works = {
        [CachePlace.Site]: emptySite,
        [CachePlace.Shop]: emptyShop,
    };
    const places = Object.values(CachePlace);
    const results = await Promise.allSettled(
        places.map((place) => works[place]()),
    );
    for (const result of results) {
        if (result.status === 'rejected') {
            captureException(result.reason);
        }
    }
    const answered = (wanted: 'fulfilled' | 'rejected') =>
        places.filter((_, index) => results[index]?.status === wanted);
    const answer: RefreshAnswer = {
        emptied: answered('fulfilled'),
        unanswered: answered('rejected'),
    };
    return new StepResponse(answer);
});

export const refreshSite = createWorkflow(
    'refresh-site',
    (input: WorkflowData<RefreshSiteInput>) => {
        const answer = emptyCachesStep();
        logAction(
            transform(
                { answer, input },
                ({
                    answer: { emptied, unanswered },
                    input: { channel, key, person },
                }) => ({
                    action: StaffAction.SystemRefresh,
                    channel,
                    details: {
                        emptied: emptied.length,
                        unanswered: unanswered.length,
                    },
                    key,
                    person: actorOf(person),
                    result:
                        emptied.length === 0
                            ? ActionResult.Failed
                            : ActionResult.Done,
                    subject: null,
                }),
            ),
        );
        return new WorkflowResponse(answer);
    },
);
