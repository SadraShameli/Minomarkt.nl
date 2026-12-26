import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';

import { confirmPrivacy } from '../../../../../workflows/account/privacy-request.ts';
import { readInput } from '../../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<PrivacyAsked>,
): Promise<void> {
    const { result } = await confirmPrivacy(scope).run({
        input: readInput(CodeInput, body),
    });
    response.json(result);
}
