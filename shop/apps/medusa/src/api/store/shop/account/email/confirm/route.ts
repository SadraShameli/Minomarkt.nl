import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/answers';

import { confirmEmailChange } from '../../../../../../workflows/account/email-change.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    const { code } = readInput(CodeInput, body);
    await confirmEmailChange(scope, code);
    response.json({ received: true });
}
