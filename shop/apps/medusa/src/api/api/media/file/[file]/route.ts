import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';

import { readEnvironment } from '../../../../../environment.ts';

const HOUR = 3600;

export function GET(
    { params }: MedusaRequest,
    response: MedusaResponse,
): void {
    const photo = new URL(
        `/api/media/file/${encodeURIComponent(params.file ?? '')}`,
        readEnvironment().SITE_ADDRESS,
    );
    response
        .set('cache-control', `public, max-age=${HOUR}`)
        .redirect(photo.href);
}
