import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import { create } from 'content-disposition';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { CONTENT_TYPES, DataFileType } from '~/workflows/customers/data-file';
import { readCopyByLink } from '~/workflows/customers/export-person';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const wanted = request.accepts(['html', 'json']);
    const { content, name, type } = await readCopyByLink(
        request.scope,
        readInput(CodeInput, request.body).code,
        wanted === 'json' ? DataFileType.Json : DataFileType.Html,
        languageOf(request),
    );
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': create(name),
            'content-type': CONTENT_TYPES[type],
            'x-content-type-options': 'nosniff',
        })
        .send(content);
}
