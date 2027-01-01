const OPENS_IN_THE_BROWSER =
    /^(?:application\/pdf|text\/plain|image\/[^;]+|audio\/[^;]+|video\/[^;]+)(?:;|$)/;

const PHOTO = 'image/';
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
    if (kind.startsWith(PHOTO)) {
        headers.set('cache-control', KEPT_FOR_EVER);
    }
    return headers;
}
