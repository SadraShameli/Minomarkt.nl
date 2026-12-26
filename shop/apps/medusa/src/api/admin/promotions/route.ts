import type { AuthenticatedMedusaRequest } from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../modules/staff/access/require-staff.ts';
import { askMedusaCoupon } from '../../../workflows/customers/medusa-coupon.ts';

export async function POST({
    auth_context: auth,
    body,
    scope,
}: AuthenticatedMedusaRequest): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponMake);
    await askMedusaCoupon(
        scope,
        { channel: Channel.Dashboard, person },
        body,
    );
}
