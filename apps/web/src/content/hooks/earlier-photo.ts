import { readFile } from 'node:fs/promises';
import path from 'node:path';

import {
    APIError,
    type CollectionAfterChangeHook,
    type CollectionAfterDeleteHook,
    type CollectionBeforeOperationHook,
    Forbidden,
    type PayloadHandler,
} from 'payload';
import * as z from 'zod';

import { ownerOnly } from '~/content/access/owner';
import { EARLIER_PHOTOS } from '~/content/collections/earlier-photos';
import { environment } from '~/environment';

import { withExactBytes } from './exact-bytes';
import { NO_REFRESH } from './refresh';

const MEDIA = 'media';
const HELD = 'replacedPhoto';
const NOT_FOUND = 404;

const NO_EARLIER_PHOTO =
    'Er is geen vorige foto meer. We bewaren die 90 dagen.';

const Described = z.object({
    alternativeText: z.string().nullish(),
    filename: z.string(),
    mimeType: z.string(),
    onlyDecoration: z.boolean().nullish(),
});

const LivePhoto = Described.extend({
    focalX: z.number().nullish(),
    focalY: z.number().nullish(),
});

const EarlierPhoto = Described.extend({
    id: z.number(),
    photoFocalX: z.number().nullish(),
    photoFocalY: z.number().nullish(),
});

const Saved = z.object({ filename: z.string().nullish(), id: z.number() });

const Held = z.object({
    bytes: z.instanceof(Buffer),
    photo: LivePhoto,
});

const UpdateArguments = z.object({ id: z.union([z.number(), z.string()]) });

async function readIfThere(file: string): Promise<Buffer | null> {
    try {
        return await readFile(file);
    } catch (error) {
        if (
            error instanceof Error &&
            'code' in error &&
            error.code === 'ENOENT'
        ) {
            return null;
        }
        throw error;
    }
}

export const holdReplacedPhoto: CollectionBeforeOperationHook = async ({
    args,
    operation,
    req,
}) => {
    const asked = UpdateArguments.safeParse(args);
    if (operation !== 'update' || req.file === undefined || !asked.success) {
        return;
    }
    const record = await req.payload.findByID({
        collection: MEDIA,
        depth: 0,
        disableErrors: true,
        id: asked.data.id,
    });
    if (!record) {
        return;
    }
    const photo = LivePhoto.parse(record);
    const bytes = await readIfThere(
        path.join(environment.PHOTOS_FOLDER, photo.filename),
    );
    if (bytes !== null) {
        req.context[HELD] = { bytes, photo } satisfies z.infer<typeof Held>;
    }
};

export const keepReplacedPhoto: CollectionAfterChangeHook = async ({
    doc,
    req,
}) => {
    const held = Held.safeParse(req.context[HELD]);
    req.context[HELD] = undefined;
    if (!held.success) {
        return;
    }
    const { filename, id } = Saved.parse(doc);
    if (held.data.photo.filename === filename) {
        return;
    }
    const { bytes, photo } = held.data;
    await req.payload.create({
        collection: EARLIER_PHOTOS,
        context: { ...NO_REFRESH, ...withExactBytes(bytes) },
        data: {
            alternativeText: photo.alternativeText,
            onlyDecoration: photo.onlyDecoration,
            photoFocalX: photo.focalX,
            photoFocalY: photo.focalY,
            photoId: id,
        },
        depth: 0,
        file: {
            data: bytes,
            mimetype: photo.mimeType,
            name: photo.filename,
            size: bytes.length,
        },
        req: { transactionID: req.transactionID },
    });
};

export const forgetEarlierPhotos: CollectionAfterDeleteHook = async ({
    id,
    req,
}) => {
    await req.payload.delete({
        collection: EARLIER_PHOTOS,
        context: NO_REFRESH,
        depth: 0,
        req: { transactionID: req.transactionID },
        where: { photoId: { equals: id } },
    });
};

export const putEarlierPhotoBack: PayloadHandler = async (req) => {
    const { payload, user } = req;
    if (!ownerOnly({ req })) {
        throw new Forbidden(req.t);
    }
    const id = z.coerce.number().int().positive().parse(req.routeParams?.id);
    const { docs } = await payload.find({
        collection: EARLIER_PHOTOS,
        depth: 0,
        limit: 1,
        sort: '-createdAt',
        where: { photoId: { equals: id } },
    });
    if (docs[0] === undefined) {
        throw new APIError(NO_EARLIER_PHOTO, NOT_FOUND, undefined, true);
    }
    const earlier = EarlierPhoto.parse(docs[0]);
    const bytes = await readFile(
        path.join(environment.PHOTOS_FOLDER, 'earlier', earlier.filename),
    );
    await payload.update({
        collection: MEDIA,
        context: withExactBytes(bytes),
        data: {
            alternativeText: earlier.alternativeText,
            focalX: earlier.photoFocalX,
            focalY: earlier.photoFocalY,
            onlyDecoration: earlier.onlyDecoration,
        },
        depth: 0,
        file: {
            data: bytes,
            mimetype: earlier.mimeType,
            name: earlier.filename,
            size: bytes.length,
        },
        id,
        overrideAccess: false,
        user,
    });
    await payload.delete({
        collection: EARLIER_PHOTOS,
        context: NO_REFRESH,
        depth: 0,
        id: earlier.id,
    });
    return Response.json({ message: 'De vorige foto staat terug.' });
};
