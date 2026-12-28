import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Day } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '~/modules/staff/access/require-staff';
import { readBody } from '~/workflows/settings/input';
import {
    DayHoursBody,
    startDayHours,
} from '~/workflows/settings/set-day-hours';
import type { DayForStaff } from '~/workflows/staff-orders/confirm-day';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<DayForStaff>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PickupHours);
    response.json(
        await startDayHours(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Day, params.day),
            readBody(DayHoursBody, body),
        ),
    );
}
