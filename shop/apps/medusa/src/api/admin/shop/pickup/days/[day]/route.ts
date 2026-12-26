import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Day, Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';
import {
    type DayForStaff,
    readDayForStaff,
} from '../../../../../../workflows/staff-orders/confirm-day.ts';

const DayQuestion = z.object({ order: Id.nullable().default(null) });

export async function GET(
    { auth_context: auth, params, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<DayForStaff>,
): Promise<void> {
    await requireStaff(scope, auth);
    const { order } = readBody(DayQuestion, query);
    response.json(
        await readDayForStaff(scope, readBody(Day, params.day), order),
    );
}
