import { isPhotoKind } from './photo-kinds';

const OPENS_IN_THE_BROWSER =
    /^(?:application\/pdf|text\/plain|image\/[^;]+|audio\/[^;]+|video\/[^;]+)(?:;|$)/;

const KEPT_FOR_EVER = 'public, max-age=31536000, immutable';

export function headersOfFile({
    headers,
}: {
    readonly headers: Headers;
}): Headers {
    const kind = headers.get('content-type') ?? '';
    if (!OPENS_IN_THE_BROWSER.test(kind)) {
        headers.set('content-disposition', 'attachment');
    }
    if (isPhotoKind(kind)) {
        headers.set('cache-control', KEPT_FOR_EVER);
    }
    return headers;
}
