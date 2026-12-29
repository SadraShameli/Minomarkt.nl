import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import * as z from 'zod';

import { readExactBody } from '~/api/read-exact-body';
import { exchangeContentCode } from '~/modules/staff/access/content-code';

const ExchangeInput = z.strictObject({
    code: z.string().min(1).max(200),
    state: z.string().min(1).max(200),
});

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<{ handle: string }>,
): Promise<void> {
    const input = await readExactBody(ExchangeInput, request.body);
    response.json({ handle: await exchangeContentCode(request, input) });
}
