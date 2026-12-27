import {
    type CollectionAfterChangeHook,
    type CollectionBeforeChangeHook,
    type CollectionBeforeValidateHook,
    type CollectionConfig,
    type PayloadRequest,
    type Plugin,
    ValidationError,
} from 'payload';
import * as z from 'zod';

import { HOME_ADDRESS } from '~/content/fields/address';
import { LinkKind } from '~/content/fields/link';
import {
    cleanAddress,
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/utilities/redirect-values';
import { environment } from '~/environment';
import { addressOf } from '~/server/content-address';

const REDIRECTS = 'redirects';
const AFTER_THE_REDIRECTS = 1;
const MOST_STEPS = 5;
const PUBLISHED = 'published';
const ARTICLE_FOLDER = /^\/kennisbank\/([^/]+)\/$/;

const MovedCollection = {
    Pages: 'pages',
    Articles: 'articles',
} as const;

type MovedCollection = (typeof MovedCollection)[keyof typeof MovedCollection];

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
    const current = readLiveAddress(
        collection,
        await req.payload.findByID({
            collection,
            depth: 0,
            disableErrors: true,
            id,
            req,
        }),
    );
    if (current !== null) {
        return current;
    }
    const { docs } = await req.payload.findVersions({
        collection,
        depth: 0,
        limit: 1,
        req,
        sort: '-updatedAt',
        where: {
            parent: { equals: id },
            'version._status': { equals: PUBLISHED },
        },
    });
    return readLiveAddress(collection, docs[0]?.version);
}

async function findRedirect(
    req: PayloadRequest,
    from: string,
): Promise<(Redirect & { id: Id }) | null> {
    const { docs } = await req.payload.find({
        collection: REDIRECTS,
        depth: 0,
        limit: 1,
        req,
        where: { from: { equals: from } },
    });
    return docs[0] === undefined
        ? null
        : Redirect.extend({ id: Id }).parse(docs[0]);
}

async function switchOff(req: PayloadRequest, from: string): Promise<void> {
    const redirect = await findRedirect(req, from);
    if (redirect?.on === true) {
        await req.payload.update({
            collection: REDIRECTS,
            data: { on: false },
            id: redirect.id,
            req,
        });
    }
}

async function redirectTo(
    req: PayloadRequest,
    from: string,
    collection: MovedCollection,
    id: number,
): Promise<void> {
    const data = {
        from,
        madeBy: MadeBy.Itself,
        on: true,
        to: {
            reference: { relationTo: collection, value: id },
            type: RedirectTarget.Content,
        },
        type: RedirectPeriod.Lasting,
    };
    const known = await findRedirect(req, from);
    await (known === null
        ? req.payload.create({ collection: REDIRECTS, data, req })
        : req.payload.update({
              collection: REDIRECTS,
              data,
              id: known.id,
              req,
          }));
}

function keyOf(collection: MovedCollection, id: Id): string {
    return `last-live-address:${collection}:${id}`;
}

function rememberLastAddress(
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

function followMove(collection: MovedCollection): CollectionAfterChangeHook {
    return async ({ doc, req }) => {
        const address = readLiveAddress(collection, doc);
        if (address === null) {
            return;
        }
        await switchOff(req, address);
        const { id } = Moved.parse(doc);
        const last = req.context[keyOf(collection, id)];
        if (
            typeof last === 'string' &&
            last !== address &&
            last !== HOME_ADDRESS
        ) {
            await redirectTo(req, last, collection, id);
        }
    };
}

async function isLive(req: PayloadRequest, path: string): Promise<boolean> {
    const article = ARTICLE_FOLDER.exec(path)?.[1];
    const [collection, address] =
        article === undefined
            ? [MovedCollection.Pages, path.replaceAll(/^\/|\/$/g, '')]
            : [MovedCollection.Articles, article];
    const { totalDocs } = await req.payload.count({
        collection,
        req,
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
            req,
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
        const next = await findRedirect(req, goal);
        const isFollowed = next?.on === true && next.id !== redirect.id;
        goal = isFollowed ? await goalOf(req, next.to) : null;
    }
    return (await isLive(req, from)) ? REFUSALS.live : null;
}

const refuseCircle: CollectionBeforeValidateHook = async ({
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

function withHooks(collection: CollectionConfig): CollectionConfig {
    const { hooks = {}, slug } = collection;
    if (slug === REDIRECTS) {
        return {
            ...collection,
            hooks: {
                ...hooks,
                beforeValidate: [...(hooks.beforeValidate ?? []), refuseCircle],
            },
        };
    }
    const moved = Object.values(MovedCollection).find((name) => name === slug);
    if (moved === undefined) {
        return collection;
    }
    return {
        ...collection,
        hooks: {
            ...hooks,
            afterChange: [...(hooks.afterChange ?? []), followMove(moved)],
            beforeChange: [
                ...(hooks.beforeChange ?? []),
                rememberLastAddress(moved),
            ],
        },
    };
}

function addHooks({ collections = [], ...config }: Parameters<Plugin>[0]) {
    return { ...config, collections: collections.map(withHooks) };
}

export const movedAddresses: Plugin = Object.assign(addHooks, {
    order: AFTER_THE_REDIRECTS,
    slug: 'moved-addresses',
});
