import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { EmailUndone } from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { undoEmailChange } from '~/workflows/account/email-undo';

export async function POST(
    { body, locale, scope }: MedusaRequest,
    response: MedusaResponse<EmailUndone>,
): Promise<void> {
    const { code } = readInput(CodeInput, body);
    response.json(await undoEmailChange(scope, code, languageOf({ locale })));
}
