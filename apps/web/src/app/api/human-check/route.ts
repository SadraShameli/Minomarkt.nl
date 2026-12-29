import { connection } from 'next/server';

import { NEVER_KEPT } from '~/app/api/requests/refuse';
import { humanCheckSiteKey } from '~/server/human-check';

export async function GET(): Promise<Response> {
    await connection();
    return Response.json(
        { siteKey: humanCheckSiteKey() },
        { headers: NEVER_KEPT },
    );
}
