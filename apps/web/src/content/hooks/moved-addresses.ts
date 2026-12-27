import { DEFAULT_LOCALE, localeOr } from '@minomarkt/shared/values/locale';
import {
    type CollectionAfterChangeHook,
    type CollectionBeforeChangeHook,
    type CollectionBeforeValidateHook,
    type Payload,
    type PayloadRequest,
    type RequiredDataFromCollectionSlug,
    ValidationError,
} from 'payload';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import {
    cleanAddress,
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/utilities/redirect-values';
import { requestIn } from '~/content/utilities/request-in';
import { environment } from '~/environment';
import { folders, routes } from '~/lib/routes';
import { addressOf } from '~/server/content-address';

const REDIRECTS = 'redirects';
const MOST_STEPS = 5;
const PUBLISHED = 'published';
const ARTICLE_FOLDER = new RegExp(`^${folders.article}/([^/]+)/$`);

export const MovedCollection = {
    Pages: 'pages',
    Articles: 'articles',
} as const;

export type MovedCollection =
    (typeof MovedCollection)[keyof typeof MovedCollection];

const TOPICS = 'topics';

const LINK_KINDS = {
    [MovedCollection.Pages]: LinkKind.Page,
    [MovedCollection.Articles]: LinkKind.Article,
} as const satisfies Readonly<Record<MovedCollection, LinkKind>>;

const Id = z.union([z.number(), z.string()]);
type Id = z.infer<typeof Id>;

const Moved = z.object({ id: z.number() });
const Saved = z.object({ id: Id });

const IdOrRecord = z.union([
    Id,
    z.object({ id: Id }).transform(({ id }) => id),
]);

const Record = z.object({
    _status: z.string().nullish(),
    address: z.string().nullish(),
});

const Redirect = z.object({
    from: z.string(),
    id: Id.optional(),
    on: z.boolean().nullish(),
    to: z.object({
        reference: z
            .object({
                relationTo: z.enum({ ...MovedCollection, Topics: TOPICS }),
                value: IdOrRecord,
            })
            .nullish(),
        type: z.enum(RedirectTarget),
        url: z.string().nullish(),
    }),
});
type Redirect = z.infer<typeof Redirect>;

const StoredRedirect = Redirect.extend({ id: Id, madeBy: z.enum(MadeBy) });

interface ContentDoor {
    readonly payload: Payload;
    readonly req?: PayloadRequest;
}

const REFUSALS = {
    circle: 'Deze doorverwijzing komt weer bij zichzelf uit. Kies een andere bestemming.',
    live: 'Op dit adres staat een pagina die live is. Een doorverwijzing werkt daar niet.',
    long: 'Deze doorverwijzing gaat langs te veel andere doorverwijzingen. Kies meteen de laatste bestemming.',
} as const;

function fullAddress(collection: MovedCollection, address: string): string {
    return addressOf(LINK_KINDS[collection], address);
}

function readLiveAddress(
    collection: MovedCollection,
    record: unknown,
): string | null {
    const read = Record.safeParse(record);
    if (!read.success || !read.data.address) {
        return null;
    }
    const { _status, address } = read.data;
    return _status === PUBLISHED ? fullAddress(collection, address) : null;
}

async function findLastLiveAddress(
    req: PayloadRequest,
    collection: MovedCollection,
    id: Id,
): Promise<string | null> {
    const own = requestIn(req, localeOr(req.locale, DEFAULT_LOCALE));
    const current = readLiveAddress(
        collection,
        await req.payload.findByID({
            collection,
            depth: 0,
            disableErrors: true,
            fallbackLocale: false,
            id,
            req: own,
        }),
    );
    if (current !== null) {
        return current;
    }
    const { docs } = await req.payload.findVersions({
        collection,
        depth: 0,
        fallbackLocale: false,
        limit: 1,
        req: own,
        sort: '-updatedAt',
        where: {
            parent: { equals: id },
            'version._status': { equals: PUBLISHED },
        },
    });
    return readLiveAddress(collection, docs[0]?.version);
}

export async function findRedirect(
    { payload, req }: ContentDoor,
    from: string,
): Promise<z.infer<typeof StoredRedirect> | null> {
    const { docs } = await payload.find({
        collection: REDIRECTS,
        depth: 0,
        limit: 1,
        req,
        where: { from: { equals: from } },
    });
    return docs[0] === undefined ? null : StoredRedirect.parse(docs[0]);
}

export async function switchOffRedirect(
    { payload, req }: ContentDoor,
    from: string,
): Promise<void> {
    const redirect = await findRedirect({ payload, req }, from);
    if (redirect?.on === true) {
        await payload.update({
            collection: REDIRECTS,
            data: { on: false },
            id: redirect.id,
            req,
        });
    }
}

export async function makeRedirect(
    { payload, req }: ContentDoor,
    from: string,
    to: RequiredDataFromCollectionSlug<typeof REDIRECTS>['to'],
): Promise<void> {
    const data = {
        from,
        madeBy: MadeBy.Itself,
        on: true,
        to,
        type: RedirectPeriod.Lasting,
    };
    const known = await findRedirect({ payload, req }, from);
    if (known === null) {
        await payload.create({ collection: REDIRECTS, data, req });
    } else if (known.on !== true || known.madeBy !== MadeBy.Owner) {
        await payload.update({
            collection: REDIRECTS,
            data,
            id: known.id,
            req,
        });
    }
}

function keyOf(collection: MovedCollection, id: Id): string {
    return `last-live-address:${collection}:${id}`;
}

export function rememberLastAddress(
    collection: MovedCollection,
): CollectionBeforeChangeHook {
    return async ({ data, operation, originalDoc, req }) => {
        if (operation === 'update' && data._status === PUBLISHED) {
            const { id } = Saved.parse(originalDoc);
            req.context[keyOf(collection, id)] = await findLastLiveAddress(
                req,
                collection,
                id,
            );
        }
        return data;
    };
}

export function followMove(
    collection: MovedCollection,
): CollectionAfterChangeHook {
    return async ({ doc, req }) => {
        const address = readLiveAddress(collection, doc);
        const isWithoutOwnWord =
            Record.safeParse(doc).data?._status === PUBLISHED &&
            localeOr(req.locale, DEFAULT_LOCALE) !== DEFAULT_LOCALE;
        if (address === null && !isWithoutOwnWord) {
            return;
        }
        const door = { payload: req.payload, req };
        if (address !== null) {
            await switchOffRedirect(door, address);
        }
        const { id } = Moved.parse(doc);
        const last = req.context[keyOf(collection, id)];
        if (
            typeof last === 'string' &&
            last !== address &&
            last !== routes.home
        ) {
            await makeRedirect(door, last, {
                reference: { relationTo: collection, value: id },
                type: RedirectTarget.Content,
            });
        }
    };
}

async function isLive(req: PayloadRequest, path: string): Promise<boolean> {
    const article = ARTICLE_FOLDER.exec(path)?.[1];
    const [collection, address = ''] =
        article === undefined
            ? [MovedCollection.Pages, path.replaceAll(/^\/|\/$/g, '')]
            : [MovedCollection.Articles, article];
    const { totalDocs } = await req.payload.count({
        collection,
        req: requestIn(req, 'all'),
        where: {
            _status: { equals: PUBLISHED },
            address: { equals: address },
        },
    });
    return totalDocs > 0;
}

function ownPath(url: string): string | null {
    const site = new URL(environment.SITE_ADDRESS);
    const goal = URL.parse(url, site);
    return goal?.host === site.host ? cleanAddress(goal.pathname) : null;
}

async function goalOf(
    req: PayloadRequest,
    { reference, type, url }: Redirect['to'],
): Promise<string | null> {
    if (type === RedirectTarget.OwnAddress) {
        return url ? ownPath(url) : null;
    }
    if (type !== RedirectTarget.Content || !reference) {
        return null;
    }
    const { relationTo, value } = reference;
    if (relationTo === TOPICS) {
        return null;
    }
    const record = Record.safeParse(
        await req.payload.findByID({
            collection: relationTo,
            depth: 0,
            disableErrors: true,
            id: value,
            req: requestIn(req, DEFAULT_LOCALE),
        }),
    );
    return record.success && record.data.address
        ? fullAddress(relationTo, record.data.address)
        : null;
}

async function findRefusal(
    req: PayloadRequest,
    redirect: Redirect,
): Promise<string | null> {
    const from = cleanAddress(redirect.from);
    let goal = await goalOf(req, redirect.to);
    for (let step = 1; goal !== null; step += 1) {
        if (goal === from) {
            return REFUSALS.circle;
        }
        if (step > MOST_STEPS) {
            return REFUSALS.long;
        }
        const next = await findRedirect({ payload: req.payload, req }, goal);
        const isFollowed = next?.on === true && next.id !== redirect.id;
        goal = isFollowed ? await goalOf(req, next.to) : null;
    }
    return (await isLive(req, from)) ? REFUSALS.live : null;
}

export const refuseCircle: CollectionBeforeValidateHook = async ({
    data,
    originalDoc,
    req,
}) => {
    const redirect = Redirect.safeParse({ ...originalDoc, ...data });
    if (!redirect.success || redirect.data.on === false) {
        return data;
    }
    const refusal = await findRefusal(req, redirect.data);
    if (refusal !== null) {
        throw new ValidationError(
            {
                collection: REDIRECTS,
                errors: [
                    { label: 'Oud adres', message: refusal, path: 'from' },
                ],
                req,
            },
            req.t,
        );
    }
    return data;
};
