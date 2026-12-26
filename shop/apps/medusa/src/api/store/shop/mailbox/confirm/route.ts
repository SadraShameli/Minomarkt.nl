import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { CodeInput, type Received } from '@minomarkt/shared/shapes/answers';

import { readBody } from '../../../../../workflows/settings/input.ts';
import { confirmMailbox } from '../../../../../workflows/shop-mailbox/confirm-mailbox.ts';

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<Received>,
): Promise<void> {
    await confirmMailbox(scope).run({ input: readBody(CodeInput, body) });
    response.json({ received: true });
}
