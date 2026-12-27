import { isProblem } from '@minomarkt/shared/shapes/answers';

import { noteRequestStart } from '~/server/shop';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

const NO_CONTENT = 204;

export async function GET(): Promise<Response> {
    const answer = await noteRequestStart();
    return isProblem(answer)
        ? refuse(answer)
        : new Response(null, { headers: NEVER_KEPT, status: NO_CONTENT });
}
