import { captureError } from '@minomarkt/observability/logger';
import type {
    CollectionAfterChangeHook,
    CollectionBeforeChangeHook,
    Payload,
    PayloadRequest,
} from 'payload';
import * as z from 'zod';

import { sendNewPhoto } from '~/content/utilities/ask-shop-about-photo';
import { photoFromMedia } from '~/content/utilities/photo-from-media';
import { isShownKind } from '~/content/utilities/photo-kinds';

const PASSED_ON = [
    'alternativeText',
    'filename',
    'focalX',
    'focalY',
    'height',
    'onlyDecoration',
    'width',
] as const;

const Earlier = z.record(z.string(), z.unknown());

const Saved = z.object({
    id: z.union([z.number(), z.string()]),
    waitsForShop: z.boolean().nullish(),
});

const Person = z.object({ medusaId: z.string() });

const WaitingPhoto = z.object({ changedBy: z.string().min(1) });

export const markChange: CollectionBeforeChangeHook = ({
    data,
    operation,
    originalDoc,
    req,
}) => {
    const before = Earlier.parse(originalDoc ?? {});
    const isChanged =
        operation === 'update' &&
        isShownKind(data.mimeType ?? before.mimeType) &&
        PASSED_ON.some(
            (field) =>
                Object.hasOwn(data, field) &&
                (data[field] ?? null) !== (before[field] ?? null),
        );
    return isChanged && req.user
        ? {
              ...data,
              changedBy: Person.parse(req.user).medusaId,
              waitsForShop: true,
          }
        : {
              ...data,
              changedBy: before.changedBy ?? null,
              waitsForShop: before.waitsForShop ?? false,
          };
};

export async function passOnPhoto(
    payload: Payload,
    id: number | string,
    req?: PayloadRequest,
): Promise<boolean> {
    try {
        const record = await payload.findByID({
            collection: 'media',
            depth: 0,
            id,
            ...(req && { req }),
            showHiddenFields: true,
        });
        const { changedBy } = WaitingPhoto.parse(record);
        const photo = photoFromMedia(record);
        if (photo === null) {
            throw new Error('Payload gave no photo.');
        }
        await sendNewPhoto(photo, changedBy);
    } catch (error) {
        captureError(
            new Error('A photo still has to be passed on', { cause: error }),
            { fields: { photo: id }, tag: 'photos' },
        );
        return false;
    }
    await payload.db.updateOne({
        collection: 'media',
        data: { changedBy: null, waitsForShop: false },
        id,
        ...(req && { req }),
    });
    return true;
}

export const passOnChange: CollectionAfterChangeHook = async ({
    doc,
    req,
}): Promise<unknown> => {
    const { id, waitsForShop } = Saved.parse(doc);
    return waitsForShop === true && (await passOnPhoto(req.payload, id, req))
        ? { ...doc, waitsForShop: false }
        : doc;
};
