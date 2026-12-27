import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput } from '@minomarkt/shared/shapes/answers';
import type { OrderPassState } from '@minomarkt/shared/shapes/checkout';

import { readOrderPass } from '~/modules/system/order-pass';
import { readBody } from '~/workflows/settings/input';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<OrderPassState>,
): Promise<void> {
    const { code } = readBody(CodeInput, body);
    response
        .set('cache-control', 'no-store')
        .json(await readOrderPass(scope, code));
}
