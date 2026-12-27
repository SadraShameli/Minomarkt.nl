import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { EmailChanged } from '@minomarkt/shared/shapes/sign-in';

import { confirmEmailChange } from '~/workflows/account/email-change';
import { readInput } from '~/api/read-input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<EmailChanged>,
): Promise<void> {
    const { code } = readInput(CodeInput, body);
    response.json(await confirmEmailChange(scope, code));
}
