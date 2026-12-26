import { setTimeout as wait } from 'node:timers/promises';

import type {
    CollectionAfterChangeHook,
    CollectionAfterDeleteHook,
    GlobalAfterChangeHook,
    PayloadRequest,
} from 'payload';

import { environment } from '~/environment';
import { CacheName, pageCacheName } from '~/server/cache-names';

export const NO_REFRESH = { withoutRefresh: true } as const;

const DRAFT = 'draft';
const LONGEST_WAIT_MS = 5000;
const LONGEST_TRANSACTION_MS = 10_000;
const TIME_BETWEEN_LOOKS_MS = 20;

const OWN_NAMES: Readonly<Record<string, CacheName>> = {
    menus: CacheName.Menus,
    redirects: CacheName.Redirects,
};

async function waitForStorage({
    payload,
    transactionID,
}: PayloadRequest): Promise<void> {
    const id = await transactionID;
    const end = Date.now() + LONGEST_TRANSACTION_MS;
    while (
        id !== undefined &&
        id !== null &&
        payload.db.sessions?.[id] !== undefined &&
        Date.now() < end
    ) {
        await wait(TIME_BETWEEN_LOOKS_MS);
    }
    await wait(TIME_BETWEEN_LOOKS_MS);
}

export async function refreshSite(names: readonly string[]): Promise<void> {
    const answer = await fetch(
        new URL('/internal/refresh', environment.SITE_URL),
        {
            body: JSON.stringify({ names }),
            headers: {
                'content-type': 'application/json',
                'x-site-key': environment.SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_WAIT_MS),
        },
    );
    if (!answer.ok) {
        throw new Error(`The site answered ${answer.status}.`);
    }
}

async function refresh(
    req: PayloadRequest,
    names: readonly string[],
): Promise<void> {
    try {
        await waitForStorage(req);
        await refreshSite(names);
    } catch (error) {
        req.payload.logger.error({
            err: error,
            msg: 'The site was not refreshed; it follows within 60 seconds',
        });
    }
}

function start(req: PayloadRequest, names: readonly string[]): void {
    if (req.context.withoutRefresh !== true) {
        void refresh(req, names);
    }
}

function namesOf(slug: string, id: number | string): string[] {
    const own =
        slug === 'pages' ? pageCacheName(String(id)) : OWN_NAMES[slug];
    return own === undefined ? [CacheName.Content] : [CacheName.Content, own];
}

export const refreshAfterChange: CollectionAfterChangeHook = ({
    collection,
    doc,
    previousDoc,
    req,
}) => {
    const isOnlyDraft =
        doc._status === DRAFT &&
        (previousDoc?._status ?? DRAFT) === DRAFT;
    if (!isOnlyDraft) {
        start(req, namesOf(collection.slug, doc.id));
    }
};

export const refreshAfterDelete: CollectionAfterDeleteHook = ({
    collection,
    id,
    req,
}) => {
    start(req, namesOf(collection.slug, id));
};

export const refreshAfterGlobal: GlobalAfterChangeHook = ({ req }) => {
    start(req, [CacheName.Content, CacheName.Site]);
};
