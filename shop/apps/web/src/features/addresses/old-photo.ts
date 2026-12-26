import type { PhotoView } from '~/server/photo';

type OldPhotos = ReadonlyMap<string, PhotoView>;

const AVIF_COPY = /^\/wp-content\/uploads\/mino-avif\/[^/]+\/([^/]+)\.avif$/;
const SMALL_COPY = /-\d+x\d+(?=\.[^./]+$)/;
const EXTENSION = /(?=\.[^./]+$)/;
const LARGE_ORIGINAL_MARKS = ['-scaled', '-rotated'] as const;

function possibleNames(name: string): readonly string[] {
    const whole = name.replace(SMALL_COPY, '');
    return [
        name,
        whole,
        ...LARGE_ORIGINAL_MARKS.map((mark) => whole.replace(EXTENSION, mark)),
    ];
}

function findByFileName(name: string, photos: OldPhotos): PhotoView | null {
    const found = [...photos].filter(([address]) =>
        address.endsWith(`/${name}`),
    );
    return found.length === 1 ? (found[0]?.[1] ?? null) : null;
}

export function findOldPhoto(
    address: string,
    photos: OldPhotos,
): PhotoView | null {
    const copied = AVIF_COPY.exec(address)?.[1];
    const find = (name: string) =>
        copied === undefined
            ? (photos.get(name) ?? null)
            : findByFileName(name, photos);
    for (const name of possibleNames(copied ?? address)) {
        const photo = find(name);
        if (photo !== null) {
            return photo;
        }
    }
    return null;
}
