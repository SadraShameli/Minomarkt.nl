import { isProblem } from '@minomarkt/shared/shapes/answers';

import { readChallenge } from '~/server/shop';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';

export async function GET(): Promise<Response> {
    const challenge = await readChallenge();
    return isProblem(challenge)
        ? refuse(challenge)
        : Response.json(challenge, { headers: NEVER_KEPT });
}
