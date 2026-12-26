import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import {
    askMedusaCouponChange,
    askMedusaCouponRemoval,
} from '../../../../workflows/customers/medusa-coupon.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

export async function POST({
    auth_context: auth,
    body,
    params,
    scope,
}: AuthenticatedMedusaRequest): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponMake);
    await askMedusaCouponChange(
        scope,
        { channel: Channel.Dashboard, person },
        readBody(Id, params.id),
        body,
    );
}

export async function DELETE({
    auth_context: auth,
    params,
    scope,
}: AuthenticatedMedusaRequest): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponRemove);
    await askMedusaCouponRemoval(
        scope,
        { channel: Channel.Dashboard, person },
        readBody(Id, params.id),
    );
}
