import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    SaveSettingsBody,
    type SettingsAnswer,
    startSaving,
} from '../../../../../workflows/settings/change-settings.ts';
import {
    type OwnerSettings,
    readOwnerSettings,
} from '../../../../../workflows/settings/read/owner-settings.ts';
import { readBody, readGroup } from '../../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OwnerSettings>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.SettingsChange);
    response.json(await readOwnerSettings(scope, readGroup(params.group)));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SettingsAnswer>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.SettingsChange);
    response.json(
        await startSaving(
            scope,
            person,
            readGroup(params.group),
            readBody(SaveSettingsBody, body),
        ),
    );
}
