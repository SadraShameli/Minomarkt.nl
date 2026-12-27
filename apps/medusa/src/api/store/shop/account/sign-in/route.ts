import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    PasswordSignInInput,
    type SignedIn,
} from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { signInWithPassword } from '~/workflows/account/sign-in-with-password';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<SignedIn>,
): Promise<void> {
    const input = readInput(PasswordSignInInput, request.body);
    const language = languageOf(request);
    response.json(
        await signInWithPassword(request.scope, { ...input, language }),
    );
}
