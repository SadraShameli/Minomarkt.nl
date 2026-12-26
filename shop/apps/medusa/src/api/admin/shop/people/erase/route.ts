import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { readAct } from '../../../../../workflows/customers/staff-act.ts';
import {
    type AskedErasing,
    ErasePersonInput,
    startErasing,
} from '../../../../../workflows/customers/start-erasing.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<AskedErasing>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PersonErase);
    response.json(
        await startErasing(
            scope,
            { channel: Channel.Dashboard, person },
            readAct(ErasePersonInput, body),
        ),
    );
}
