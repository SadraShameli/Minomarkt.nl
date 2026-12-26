import { zodValidator } from '@medusajs/framework';
import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import * as z from 'zod';

import { readEnvironment } from '../../../../environment.ts';
import {
    ContentState,
    makeContentCode,
} from '../../../../modules/staff/access/content-code.ts';

const LinkInput = z.strictObject({ state: ContentState });

interface ContentLink {
    readonly address: string;
}

export function GET(
    _request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ContentLink>,
): void {
    const { SITE_ADDRESS } = readEnvironment();
    response.json({ address: new URL('/admin', SITE_ADDRESS).href });
}

export async function POST(
    request: AuthenticatedMedusaRequest,
    response: MedusaResponse<ContentLink>,
): Promise<void> {
    const { state } = await zodValidator(LinkInput, request.body);
    const code = await makeContentCode(request, state);
    const address = new URL(
        '/staff/callback',
        readEnvironment().SITE_ADDRESS,
    );
    address.search = new URLSearchParams({ code, state }).toString();
    response.set('cache-control', 'no-store').json({ address: address.href });
}
