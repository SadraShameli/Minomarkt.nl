import 'server-only';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';

import { readSession } from '~/server/session';

export async function whenSignedIn<Own>(
    read: () => Promise<Own>,
): Promise<Own | Refusal> {
    return (await readSession()) === null
        ? { code: ProblemCode.NotAllowed, values: {} }
        : read();
}
