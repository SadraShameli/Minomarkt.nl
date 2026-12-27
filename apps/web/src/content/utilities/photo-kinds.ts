export const DRAWING_KIND = 'image/svg+xml';

export const PHOTO_KINDS = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
] as const;

export const SHOWN_KINDS: string[] = [...PHOTO_KINDS, DRAWING_KIND];

export const ONLY_PHOTOS = { mimeType: { in: SHOWN_KINDS } };

export function isShownKind(kind: unknown): boolean {
    return typeof kind === 'string' && SHOWN_KINDS.includes(kind);
}
