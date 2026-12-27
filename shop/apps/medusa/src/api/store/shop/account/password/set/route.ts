import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type Session,
    SetPasswordInput,
} from '@minomarkt/shared/shapes/sign-in';

import { setPassword } from '~/workflows/account/passwords';
import { readInput } from '~/api/read-input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Session>,
): Promise<void> {
    const input = readInput(SetPasswordInput, body);
    response.json(await setPassword(scope, input));
}
