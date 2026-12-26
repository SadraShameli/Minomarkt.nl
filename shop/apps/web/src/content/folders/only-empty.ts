import { APIError, type CollectionBeforeDeleteHook } from 'payload';

import { media } from '~/content/collections/media';

function countWith(count: number, one: string, more: string): string[] {
    if (count === 0) {
        return [];
    }
    return [`${count} ${count === 1 ? one : more}`];
}

export const onlyEmpty: CollectionBeforeDeleteHook = async ({
    collection,
    id,
    req,
}) => {
    const where = { folder: { equals: id } };
    const photos = await req.payload.count({
        collection: media.slug,
        req,
        where,
    });
    const folders = await req.payload.count({
        collection: collection.slug,
        req,
        where,
    });
    const things = photos.totalDocs + folders.totalDocs;
    if (things === 0) {
        return;
    }
    const inside = [
        ...countWith(photos.totalDocs, 'foto', "foto's"),
        ...countWith(folders.totalDocs, 'map', 'mappen'),
    ].join(' en ');
    throw new APIError(
        `In deze map ${things === 1 ? 'zit' : 'zitten'} nog ${inside}. Verplaats of verwijder eerst wat erin zit.`,
        400,
        undefined,
        true,
    );
};
