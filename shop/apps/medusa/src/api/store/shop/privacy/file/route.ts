import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';

import {
    CONTENT_TYPES,
    DataFileType,
} from '../../../../../workflows/customers/data-file.ts';
import { readCopyByLink } from '../../../../../workflows/customers/export-person.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    request: MedusaRequest<unknown>,
    response: MedusaResponse,
): Promise<void> {
    const wanted = request.accepts(['html', 'json']);
    const { content, name, type } = await readCopyByLink(
        request.scope,
        readInput(CodeInput, request.body).code,
        wanted === 'json' ? DataFileType.Json : DataFileType.Html,
    );
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': `attachment; filename="${name}"`,
            'content-type': CONTENT_TYPES[type],
            'x-content-type-options': 'nosniff',
        })
        .send(content);
}
