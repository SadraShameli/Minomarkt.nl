import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { EmailUndone } from '@minomarkt/shared/shapes/sign-in';

import { undoEmailChange } from '../../../../../../workflows/account/email-undo.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<EmailUndone>,
): Promise<void> {
    const { code } = readInput(CodeInput, body);
    response.json(await undoEmailChange(scope, code));
}
