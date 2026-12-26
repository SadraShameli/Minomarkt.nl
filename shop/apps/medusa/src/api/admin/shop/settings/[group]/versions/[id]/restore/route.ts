import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../../../modules/staff/access/require-staff.ts';
import {
    RestoreSettingsBody,
    type SettingsAnswer,
    startRestoring,
} from '../../../../../../../../workflows/settings/change-settings.ts';
import {
    readBody,
    readGroup,
} from '../../../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SettingsAnswer>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SettingsChange);
    response.json(
        await startRestoring(
            scope,
            person,
            readGroup(params.group),
            readBody(Id, params.id),
            readBody(RestoreSettingsBody, body),
        ),
    );
}
