import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { SignedInByLink } from '@minomarkt/shared/shapes/sign-in';

import { readVisitor } from '~/api/limits/visitor';
import { readInput } from '~/api/read-input';
import { useAccountLink } from '~/workflows/account/use-sign-in-link';

export async function POST(
    request: MedusaRequest<unknown>,
    response: MedusaResponse<SignedInByLink>,
): Promise<void> {
    const { code } = readInput(CodeInput, request.body);
    const visitor = readVisitor(request, request.path);
    response.json(await useAccountLink(request.scope, { code, visitor }));
}
