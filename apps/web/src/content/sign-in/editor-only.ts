import { ContentPlace } from '@minomarkt/shared/values/content-place';

import { isReading } from '~/lib/requests';

import { placeOf } from './place';

const NOT_FOUND = 404;

interface Asked {
    readonly params: Promise<{ readonly slug?: string[] }>;
}

async function isPublicFile(
    request: Request,
    { params }: Asked,
): Promise<boolean> {
    const { slug = [] } = await params;
    const [collection, kind] = slug;
    return (
        isReading(request.method) &&
        slug.length === 3 &&
        collection === 'media' &&
        kind === 'file'
    );
}

export function editorOnly<Context extends Asked>(
    handle: (request: Request, context: Context) => Promise<Response>,
) {
    return async (request: Request, context: Context): Promise<Response> =>
        placeOf(request.headers) === ContentPlace.Editor ||
        (await isPublicFile(request, context))
            ? handle(request, context)
            : new Response(null, { status: NOT_FOUND });
}
