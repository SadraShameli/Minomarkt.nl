import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { LinkView } from '@minomarkt/shared/shapes/sign-in';

import { lookAtAccountLink } from '../../../../../../workflows/account/use-sign-in-link.ts';
import { readInput } from '../../../../../read-input.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<LinkView>,
): Promise<void> {
    const { code } = readInput(CodeInput, body);
    response.json(await lookAtAccountLink(scope, code));
}
