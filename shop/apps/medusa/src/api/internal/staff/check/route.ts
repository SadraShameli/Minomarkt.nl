import { zodValidator } from '@medusajs/framework';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import * as z from 'zod';

import { readContentPerson } from '../../../../modules/staff/access/content-code.ts';

const CheckInput = z.strictObject({ handle: z.string().min(1).max(200) });

export async function POST(
    request: MedusaRequest,
    response: MedusaResponse<StaffPerson>,
): Promise<void> {
    const { handle } = await zodValidator(CheckInput, request.body);
    response.json(await readContentPerson(request, handle));
}
