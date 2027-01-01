import type { MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { EmailChanged } from '@minomarkt/shared/shapes/sign-in';

import { readInput } from '~/api/read-input';
import {
    customerIdOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { confirmEmailChange } from '~/workflows/account/email-change';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<EmailChanged>,
): Promise<void> {
    const { code } = readInput(CodeInput, request.body);
    response.json(
        await confirmEmailChange(request.scope, {
            code,
            customerId: customerIdOf(request),
            language: languageOf(request),
        }),
    );
}
