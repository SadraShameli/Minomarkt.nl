const OPENS_IN_THE_BROWSER =
    /^(?:application\/pdf|text\/plain|image\/[^;]+|audio\/[^;]+|video\/[^;]+)(?:;|$)/;

export function onlyOpenSafeKinds({
    headers,
}: {
    readonly headers: Headers;
}): Headers {
    if (!OPENS_IN_THE_BROWSER.test(headers.get('content-type') ?? '')) {
        headers.set('content-disposition', 'attachment');
    }
    return headers;
}
