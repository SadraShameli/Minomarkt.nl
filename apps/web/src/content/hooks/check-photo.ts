import type { CollectionBeforeOperationHook } from 'payload';
import sharp from 'sharp';

import { PHOTO_KINDS } from '~/content/utilities/photo-kinds';

import { isNamedSvg } from './clean-svg';
import { refusedFile } from './refuse-file';

const NOT_A_PHOTO =
    'Deze foto kan niet worden gelezen. Sla hem opnieuw op en probeer het nog eens.';

function isPhotoKind(kind: string | undefined): boolean {
    return PHOTO_KINDS.some((known) => known === kind);
}

async function readKind(data: Buffer): Promise<string | undefined> {
    try {
        const { mediaType } = await sharp(data).metadata();
        return mediaType;
    } catch {
        return undefined;
    }
}

export const checkPhoto: CollectionBeforeOperationHook = async ({ req }) => {
    const { file } = req;
    if (
        file === undefined ||
        isNamedSvg(file.name) ||
        !isPhotoKind(file.mimetype)
    ) {
        return;
    }
    if (!isPhotoKind(await readKind(file.data))) {
        throw refusedFile(req, NOT_A_PHOTO);
    }
};
