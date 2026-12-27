import type { Moment } from '@minomarkt/infra/start-data/data/moment';
import type { ContentState } from '@minomarkt/infra/start-data/data/pages';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import {
    type CollectionSlug,
    getPayload,
    type Payload,
    type TransformCollectionWithSelect,
    type TypedCollectionSelect,
    type Where,
} from 'payload';

import { NO_REFRESH } from '~/content/hooks/refresh';
import config from '~/payload.config';

type Values = Record<string, unknown>;

export async function load(
    work: (payload: Payload) => Promise<void>,
): Promise<void> {
    const payload = await getPayload({ config });
    try {
        await work(payload);
    } finally {
        await payload.destroy();
    }
}

export function tellSkipped(what: string): void {
    console.log(`Overgeslagen: ${what}`);
}

export function dateOf({ daysFromNow, time }: Moment): Date {
    return momentOf(addDays(dayOf(new Date()), daysFromNow), time);
}

export function textOf(...paragraphs: readonly string[]) {
    return {
        root: {
            children: paragraphs.map((text) => ({
                children: [
                    {
                        detail: 0,
                        format: 0,
                        mode: 'normal',
                        style: '',
                        text,
                        type: 'text',
                        version: 1,
                    },
                ],
                direction: null,
                format: '',
                indent: 0,
                textFormat: 0,
                type: 'paragraph',
                version: 1,
            })),
            direction: null,
            format: '',
            indent: 0,
            type: 'root',
            version: 1,
        },
    };
}

export async function findOne<Slug extends CollectionSlug>(
    payload: Payload,
    collection: Slug,
    where: Where,
): Promise<
    | TransformCollectionWithSelect<Slug, TypedCollectionSelect[Slug]>
    | undefined
> {
    const { docs } = await payload.find({
        collection,
        depth: 0,
        draft: true,
        limit: 1,
        where,
    });
    return docs[0];
}

export async function ensure(
    payload: Payload,
    collection: CollectionSlug,
    where: Where,
    data: Values,
): Promise<number> {
    const known = await findOne(payload, collection, where);
    const record =
        known ??
        (await payload.create({
            collection,
            context: NO_REFRESH,
            data,
            depth: 0,
        }));
    return record.id;
}

export async function ensureInState(
    payload: Payload,
    collection: CollectionSlug,
    where: Where,
    data: Values,
    state: ContentState,
): Promise<number> {
    const known = await findOne(payload, collection, where);
    if (known !== undefined) {
        return known.id;
    }
    const isLive = state.kind === 'published';
    const record: Values = {
        ...data,
        _status: isLive ? 'published' : 'draft',
    };
    const { id } = await payload.create({
        collection,
        context: NO_REFRESH,
        data: record,
        depth: 0,
        draft: !isLive,
    });
    if (state.kind === 'planned') {
        await payload.create({
            collection: 'payload-jobs',
            data: {
                input: {
                    doc: { relationTo: collection, value: String(id) },
                    type: 'publish',
                },
                taskSlug: 'schedulePublish',
                waitUntil: dateOf(state.publishAt).toISOString(),
            },
            depth: 0,
        });
    }
    return id;
}
