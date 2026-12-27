import 'server-only';

import type { SiteCleanUp } from '@minomarkt/shared/shapes/site-clean-up';
import { subDays } from 'date-fns';
import type { CollectionSlug, Payload, Where } from 'payload';

import { passOnPhoto } from '~/content/hooks/photo-changed';

import { openPayload } from './read';

const DAYS_OF_JOBS = 7;
const DAYS_OF_UNKNOWN_ADDRESSES = 90;

async function deleteOld(
    payload: Payload,
    collection: CollectionSlug,
    where: Where,
): Promise<number> {
    const { docs, errors } = await payload.delete({
        collection,
        depth: 0,
        where,
    });
    if (errors.length > 0) {
        throw new Error(
            `${errors.length} old records of ${collection} are still there.`,
        );
    }
    return docs.length;
}

async function passOnWaitingPhotos(
    payload: Payload,
): Promise<Pick<SiteCleanUp, 'photosPassedOn' | 'photosWaiting'>> {
    const { docs } = await payload.find({
        collection: 'media',
        depth: 0,
        pagination: false,
        select: { waitsForShop: true },
        where: { waitsForShop: { equals: true } },
    });
    let photosPassedOn = 0;
    for (const { id } of docs) {
        photosPassedOn += (await passOnPhoto(payload, id)) ? 1 : 0;
    }
    return { photosPassedOn, photosWaiting: docs.length - photosPassedOn };
}

export async function cleanUpContent(now: Date): Promise<SiteCleanUp> {
    const payload = await openPayload();
    const before = (days: number) => subDays(now, days).toISOString();
    return {
        ...(await passOnWaitingPhotos(payload)),
        finishedJobs: await deleteOld(payload, 'payload-jobs', {
            and: [
                {
                    or: [
                        { completedAt: { exists: true } },
                        { hasError: { equals: true } },
                    ],
                },
                { updatedAt: { less_than: before(DAYS_OF_JOBS) } },
            ],
        }),
        unknownAddresses: await deleteOld(payload, 'unknown-addresses', {
            lastSeen: { less_than: before(DAYS_OF_UNKNOWN_ADDRESSES) },
        }),
    };
}
