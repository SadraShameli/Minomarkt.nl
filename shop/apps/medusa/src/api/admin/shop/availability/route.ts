import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    type Availability,
    type AvailabilityItem,
    AvailabilityQuestion,
    SetAvailabilityBody,
} from '../../../../workflows/catalogue/availability.ts';
import { readAvailability } from '../../../../workflows/catalogue/read/read-availability.ts';
import { startSettingAvailability } from '../../../../workflows/catalogue/set-availability.ts';
import { readInput } from '../../../read-input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<Availability>,
): Promise<void> {
    await requireStaff(scope, auth);
    response.json(
        await readAvailability(scope, readInput(AvailabilityQuestion, query)),
    );
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<AvailabilityItem>,
): Promise<void> {
    const person = await requireStaff(
        scope,
        auth,
        StaffAction.AvailabilitySet,
    );
    response.json(
        await startSettingAvailability(
            scope,
            person,
            readInput(SetAvailabilityBody, body),
        ),
    );
}
