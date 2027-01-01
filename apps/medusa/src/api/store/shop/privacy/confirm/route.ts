import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { PrivacyAsked } from '@minomarkt/shared/shapes/privacy';

import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { confirmPrivacy } from '~/workflows/account/privacy-request';

export async function POST(
    { body, locale, scope }: MedusaRequest,
    response: MedusaResponse<PrivacyAsked>,
): Promise<void> {
    const { result } = await confirmPrivacy(scope).run({
        input: {
            ...readInput(CodeInput, body),
            language: languageOf({ locale }),
        },
    });
    response.json(result);
}
