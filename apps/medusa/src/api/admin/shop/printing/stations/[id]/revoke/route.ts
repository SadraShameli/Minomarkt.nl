import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { requireStaff } from '~/modules/staff/access/require-staff';
import {
    askToWithdraw,
    withdrawStation,
} from '~/workflows/printing/save-station';
import { readBody } from '~/workflows/settings/input';

const Body = z.object({
    confirmation: z.string().min(1).max(200).optional(),
});

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<{ readonly id: string }>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PrintStation);
    const id = readBody(Id, params.id);
    const { confirmation } = readBody(Body, body ?? {});
    if (confirmation === undefined) {
        await askToWithdraw(scope, person, id);
        return;
    }
    await withdrawStation(scope, person, id, confirmation);
    response.json({ id });
}
