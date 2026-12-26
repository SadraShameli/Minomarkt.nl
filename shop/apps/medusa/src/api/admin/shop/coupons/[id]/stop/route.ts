import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../../modules/staff/access/require-staff.ts';
import type { SavedCoupon } from '../../../../../../workflows/customers/save-coupon.ts';
import {
    NothingElse,
    readAct,
} from '../../../../../../workflows/customers/staff-act.ts';
import { startStoppingCoupon } from '../../../../../../workflows/customers/start-coupon.ts';
import { readBody } from '../../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedCoupon>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponStop);
    response.json(
        await startStoppingCoupon(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(NothingElse, body ?? {}),
        ),
    );
}
