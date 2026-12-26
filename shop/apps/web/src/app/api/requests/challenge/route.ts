import { readChallenge } from '~/server/shop';
import { isProblem } from '~/server/shop-shapes';

import { NEVER_KEPT, refuse } from '../refuse';

export async function GET(): Promise<Response> {
    const challenge = await readChallenge();
    return isProblem(challenge)
        ? refuse(challenge)
        : Response.json(challenge, { headers: NEVER_KEPT });
}
