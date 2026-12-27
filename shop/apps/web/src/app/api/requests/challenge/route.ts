import { isProblem } from '@minomarkt/shared/shapes/answers';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { readChallenge } from '~/server/shop';

export async function GET(): Promise<Response> {
    const challenge = await readChallenge();
    return isProblem(challenge)
        ? refuse(challenge)
        : Response.json(challenge, { headers: NEVER_KEPT });
}
