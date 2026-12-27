import { setTimeout as wait } from 'node:timers/promises';

import { captureError } from '@minomarkt/observability/logger';
import type {
    CollectionAfterChangeHook,
    CollectionAfterDeleteHook,
    GlobalAfterChangeHook,
    PayloadRequest,
} from 'payload';
import * as z from 'zod';

import { environment } from '~/environment';
import { CacheName, pageCacheName } from '~/server/cache-names';

export const NO_REFRESH = { withoutRefresh: true } as const;

const DRAFT = 'draft';
const Earlier = z
    .object({
        _status: z.string().nullish(),
        filename: z.string().nullish(),
    })
    .nullish();
const Saved = z.object({
    _status: z.string().nullish(),
    filename: z.string().nullish(),
    id: z.union([z.number(), z.string()]),
});

const LONGEST_WAIT_MS = 5000;
const LONGEST_TRANSACTION_MS = 10_000;
const TIME_BETWEEN_LOOKS_MS = 20;

const OWN_NAMES: Readonly<Record<string, CacheName>> = {
    menus: CacheName.Menus,
};

const EVERYTHING = { all: true } as const;

type Change = typeof EVERYTHING | { readonly names: readonly string[] };

async function waitForStorage({
    payload,
    transactionID,
}: PayloadRequest): Promise<void> {
    const id = await transactionID;
    const end = Date.now() + LONGEST_TRANSACTION_MS;
    while (
        id !== undefined &&
        payload.db.sessions?.[id] !== undefined &&
        Date.now() < end
    ) {
        await wait(TIME_BETWEEN_LOOKS_MS);
    }
    await wait(TIME_BETWEEN_LOOKS_MS);
}

async function refreshSite(change: Change): Promise<void> {
    const answer = await fetch(
        new URL('/internal/refresh', environment.SITE_URL),
        {
            body: JSON.stringify(change),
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

async function refresh(req: PayloadRequest, change: Change): Promise<void> {
    try {
        await waitForStorage(req);
        await refreshSite(change);
    } catch (error) {
        captureError(
            new Error('The site was not told of a change', { cause: error }),
            { tag: 'content' },
        );
    }
}

function start(req: PayloadRequest, change: Change): void {
    if (req.context.withoutRefresh !== true) {
        void refresh(req, change);
    }
}

function namesOf(slug: string, id: number | string): string[] {
    const own = slug === 'pages' ? pageCacheName(String(id)) : OWN_NAMES[slug];
    return own === undefined ? [CacheName.Content] : [CacheName.Content, own];
}

export const refreshAfterChange: CollectionAfterChangeHook = ({
    collection,
    doc,
    previousDoc,
    req,
}) => {
    const { _status, filename, id } = Saved.parse(doc);
    const before = Earlier.parse(previousDoc);
    const isOnlyDraft =
        _status === DRAFT && (before?._status ?? DRAFT) === DRAFT;
    const isOldFileGone =
        Boolean(before?.filename) && before?.filename !== filename;
    if (!isOnlyDraft) {
        start(
            req,
            isOldFileGone
                ? EVERYTHING
                : { names: namesOf(collection.slug, id) },
        );
    }
};

export const refreshAfterDelete: CollectionAfterDeleteHook = ({
    collection,
    id,
    req,
}) => {
    start(req, { names: namesOf(collection.slug, id) });
};

export const refreshAfterGlobal: GlobalAfterChangeHook = ({ req }) => {
    start(req, { names: [CacheName.Content, CacheName.Site] });
};
