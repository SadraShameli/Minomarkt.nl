import { noteRequestStart } from '~/server/shop';
import { isProblem } from '~/server/shop-shapes';

import { NEVER_KEPT, refuse } from '../refuse';

const NO_CONTENT = 204;

export async function GET(): Promise<Response> {
    const answer = await noteRequestStart();
    return isProblem(answer)
        ? refuse(answer)
        : new Response(null, { headers: NEVER_KEPT, status: NO_CONTENT });
}
