import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ContentPlace } from '@minomarkt/shared/values/content-place';
import * as z from 'zod';

import { readExactBody } from '~/api/read-exact-body';
import { readContentPerson } from '~/modules/staff/access/content-code';

const CheckInput = z.strictObject({
    handle: z.string().min(1).max(200),
    place: z.enum(ContentPlace),
});

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<StaffPerson>,
): Promise<void> {
    const input = await readExactBody(CheckInput, request.body);
    response.json(await readContentPerson(request, input));
}
