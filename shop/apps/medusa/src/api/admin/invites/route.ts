import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../modules/staff/access/require-staff.ts';
import { readBody } from '../../../workflows/settings/input.ts';
import {
    runStaffChange,
    StaffWork,
} from '../../../workflows/staff/change-staff.ts';
import { wantedFromEmail } from '../../../workflows/staff/medusa-staff.ts';
import { NewStaff } from '../../../workflows/staff/staff-rules.ts';
import { readInvites } from './read-invites.ts';

const OnlyEmail = NewStaff.pick({ email: true }).loose();

export async function GET(
    {
        auth_context: auth,
        filterableFields,
        queryConfig,
        scope,
    }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.StaffChange);
    const { data: invites, metadata } = await readInvites(scope, {
        filters: filterableFields,
        pagination: queryConfig.pagination,
    });
    response.json({
        count: metadata?.count ?? invites.length,
        invites,
        limit: metadata?.take ?? invites.length,
        offset: metadata?.skip ?? 0,
    });
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.StaffChange);
    const { email } = readBody(OnlyEmail, body);
    await runStaffChange(scope, person, {
        wanted: wantedFromEmail(email),
        work: StaffWork.Invite,
    });
    const { data } = await readInvites(scope, { filters: { email } });
    response.json({ invite: data[0] });
}
