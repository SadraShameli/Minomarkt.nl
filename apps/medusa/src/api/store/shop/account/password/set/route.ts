import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
    type Session,
    SetPasswordInput,
} from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { setPassword } from '~/workflows/account/passwords';

export async function POST(
    { body, locale, scope }: MedusaRequest,
    response: MedusaResponse<Session>,
): Promise<void> {
    const input = readInput(SetPasswordInput, body);
    response.json(await setPassword(scope, input, languageOf({ locale })));
}
