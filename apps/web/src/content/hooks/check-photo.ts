import type { CollectionBeforeOperationHook } from 'payload';
import sharp from 'sharp';

import { isNamedSvg } from './clean-svg';
import { refusedFile } from './refuse-file';

export const PHOTO_KINDS = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
] as const;

const NOT_A_PHOTO =
    'Dit bestand kan niet worden gebruikt. Kies een foto of tekening als JPG, PNG, WebP, AVIF, GIF of SVG.';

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
    if (file === undefined || isNamedSvg(file.name)) {
        return;
    }
    const kind = await readKind(file.data);
    if (!PHOTO_KINDS.some((allowed) => allowed === kind)) {
        throw refusedFile(req, NOT_A_PHOTO);
    }
};
