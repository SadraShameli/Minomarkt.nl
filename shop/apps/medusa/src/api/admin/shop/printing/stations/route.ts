import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    askToPair,
    type PairedStation,
    pairStation,
    PairStationBody,
} from '../../../../../workflows/printing/save-station.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

const Body = z.union([
    z.object({ confirmation: z.string().min(1).max(200) }),
    PairStationBody,
]);

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<PairedStation>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PrintStation);
    const asked = readBody(Body, body);
    const paired =
        'confirmation' in asked
            ? await pairStation(scope, person, asked.confirmation)
            : await askToPair(scope, person, asked);
    response.setHeader('Cache-Control', 'no-store, private');
    response.json(paired);
}
