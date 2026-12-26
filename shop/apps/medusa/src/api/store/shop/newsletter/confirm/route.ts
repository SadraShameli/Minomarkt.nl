import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { NewsletterAnswer } from '@minomarkt/shared/shapes/newsletter';

import { confirmSignup } from '../../../../../workflows/newsletter/confirm-signup.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<NewsletterAnswer>,
): Promise<void> {
    const { result } = await confirmSignup(scope).run({
        input: readBody(CodeInput, body),
    });
    response.set('Cache-Control', 'no-store').json(result);
}
