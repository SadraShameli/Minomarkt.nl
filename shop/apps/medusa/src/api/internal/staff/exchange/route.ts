import { zodValidator } from '@medusajs/framework';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import * as z from 'zod';

import { exchangeContentCode } from '../../../../modules/staff/access/content-code.ts';

const ExchangeInput = z.strictObject({
    code: z.string().min(1).max(200),
    state: z.string().min(1).max(200),
});

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<{ handle: string }>,
): Promise<void> {
    const input = await zodValidator(ExchangeInput, request.body);
    response.json({ handle: await exchangeContentCode(request, input) });
}
