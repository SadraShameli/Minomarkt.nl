import type {
    CollectionAfterChangeHook,
    CollectionBeforeChangeHook,
    Payload,
    PayloadRequest,
} from 'payload';
import * as z from 'zod';

import { sendNewPhoto } from '~/content/ask-shop-about-photo';
import { photoFromMedia } from '~/content/photo-from-media';

const PASSED_ON = [
    'alternativeText',
    'filename',
    'focalX',
    'focalY',
    'height',
    'onlyDecoration',
    'width',
] as const;

const WaitingPhoto = z.object({ changedBy: z.string().min(1) });

export const markChange: CollectionBeforeChangeHook = ({
    data,
    operation,
    originalDoc,
    req,
}) => {
    const isChanged =
        operation === 'update' &&
        PASSED_ON.some(
            (field) =>
                field in data &&
                (data[field] ?? null) !== (originalDoc?.[field] ?? null),
        );
    return isChanged && req.user
        ? { ...data, changedBy: req.user.medusaId, waitsForShop: true }
        : {
              ...data,
              changedBy: originalDoc?.changedBy ?? null,
              waitsForShop: originalDoc?.waitsForShop ?? false,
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
            req,
            showHiddenFields: true,
        });
        const { changedBy } = WaitingPhoto.parse(record);
        const photo = photoFromMedia(record);
        if (photo === null) {
            throw new Error('Payload gave no photo.');
        }
        await sendNewPhoto(photo, changedBy);
    } catch (error) {
        payload.logger.error(
            { err: error },
            `Photo ${id} still has to be passed on.`,
        );
        return false;
    }
    await payload.db.updateOne({
        collection: 'media',
        data: { changedBy: null, waitsForShop: false },
        id,
        req,
    });
    return true;
}

export const passOnChange: CollectionAfterChangeHook = async ({
    doc,
    req,
}) =>
    doc.waitsForShop === true && (await passOnPhoto(req.payload, doc.id, req))
        ? { ...doc, waitsForShop: false }
        : doc;
