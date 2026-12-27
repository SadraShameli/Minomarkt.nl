import type { PhotoView } from '~/content/photo-from-media';

export type OldPhotoQuestion =
    { readonly oldAddress: string } | { readonly oldId: number };

export type FindOldPhoto = (
    question: OldPhotoQuestion,
) => Promise<PhotoView | null>;

const AVIF_COPY = /^\/wp-content\/uploads\/mino-avif\/(\d{1,9})-[^/]+\/[^/]+$/;
const SMALL_COPY = /-\d+x\d+(?=\.[^./]+$)/;
const EXTENSION = /(?=\.[^./]+$)/;
const LARGE_ORIGINAL_MARKS = ['-scaled', '-rotated'] as const;

function possibleAddresses(address: string): readonly string[] {
    const whole = address.replace(SMALL_COPY, '');
    return [
        ...new Set([
            address,
            whole,
            ...LARGE_ORIGINAL_MARKS.map((mark) =>
                whole.replace(EXTENSION, mark),
            ),
        ]),
    ];
}

export async function findOldPhoto(
    address: string,
    find: FindOldPhoto,
): Promise<PhotoView | null> {
    const oldId = AVIF_COPY.exec(address)?.[1];
    if (oldId !== undefined) {
        return find({ oldId: Number(oldId) });
    }
    for (const oldAddress of possibleAddresses(address)) {
        const photo = await find({ oldAddress });
        if (photo !== null) {
            return photo;
        }
    }
    return null;
}
