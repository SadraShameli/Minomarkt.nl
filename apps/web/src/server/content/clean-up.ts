import 'server-only';

import type { SiteCleanUp } from '@minomarkt/shared/shapes/site-clean-up';
import { subDays } from 'date-fns';
import type { Payload } from 'payload';

import { passOnPhoto } from '~/content/hooks/photo-changed';

import { openPayload } from './read';

const DAYS_OF_JOBS = 7;

async function deleteOldJobs(payload: Payload, now: Date): Promise<number> {
    const before = subDays(now, DAYS_OF_JOBS).toISOString();
    const { docs, errors } = await payload.delete({
        collection: 'payload-jobs',
        depth: 0,
        where: {
            and: [
                {
                    or: [
                        { completedAt: { exists: true } },
                        { hasError: { equals: true } },
                    ],
                },
                { updatedAt: { less_than: before } },
            ],
        },
    });
    if (errors.length > 0) {
        throw new Error(`${errors.length} old jobs are still there.`);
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
    return {
        ...(await passOnWaitingPhotos(payload)),
        finishedJobs: await deleteOldJobs(payload, now),
    };
}
