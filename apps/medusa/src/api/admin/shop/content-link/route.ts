import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ContentPlace } from '@minomarkt/shared/values/content-place';
import * as z from 'zod';

import { readExactBody } from '~/api/read-exact-body';
import { readEnvironment } from '~/environment';
import {
    ContentState,
    makeContentCode,
} from '~/modules/staff/access/content-code';

const LinkInput = z.strictObject({
    place: z.enum(ContentPlace),
    state: ContentState,
});

interface ContentLink {
    readonly address: string;
}

export function GET(
    _request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ContentLink>,
): void {
    const { CMS_ADDRESS } = readEnvironment();
    response.json({ address: new URL(CMS_ADDRESS).origin });
}

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ContentLink>,
): Promise<void> {
    const { place, state } = await readExactBody(LinkInput, request.body);
    const code = await makeContentCode(request, { place, state });
    const { CMS_ADDRESS, SITE_ADDRESS } = readEnvironment();
    const address = new URL(
        '/staff/callback',
        place === ContentPlace.Editor ? CMS_ADDRESS : SITE_ADDRESS,
    );
    address.search = new URLSearchParams({ code, state }).toString();
    response.set('cache-control', 'no-store').json({ address: address.href });
}
