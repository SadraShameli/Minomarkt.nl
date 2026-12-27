import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { LimitName } from '@minomarkt/shared/limits';
import { CodeInput } from '@minomarkt/shared/shapes/basics';
import type { SignedInByLink } from '@minomarkt/shared/shapes/sign-in';

import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import { languageOf } from '~/api/store/shop/visitor';
import { useAccountLink } from '~/workflows/account/use-sign-in-link';

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<SignedInByLink>,
): Promise<void> {
    const { code } = readInput(CodeInput, request.body);
    const visitor = readVisitor(
        request,
        request.path,
        LimitName.RegisterIp,
    );
    const language = languageOf(request);
    response.json(
        await useAccountLink(request.scope, { code, language, visitor }),
    );
}
