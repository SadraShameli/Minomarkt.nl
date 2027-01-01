export const DRAWING_KIND = 'image/svg+xml';

export const PHOTO_KINDS = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
] as const;

const SHOWN_KINDS: string[] = [...PHOTO_KINDS, DRAWING_KIND];

export const ONLY_PHOTOS = { mimeType: { in: SHOWN_KINDS } };

const ANY_PHOTO = 'image/';

export function isPhotoKind(kind: string): boolean {
    return kind.startsWith(ANY_PHOTO);
}

export function isShownKind(kind: unknown): boolean {
    return typeof kind === 'string' && SHOWN_KINDS.includes(kind);
}
