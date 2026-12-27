import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    PasswordSignInInput,
    type SignedIn,
} from '@minomarkt/shared/shapes/sign-in';

import { signInWithPassword } from '~/workflows/account/sign-in-with-password';
import { readInput } from '~/api/read-input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<SignedIn>,
): Promise<void> {
    const input = readInput(PasswordSignInInput, body);
    response.json(await signInWithPassword(scope, input));
}
