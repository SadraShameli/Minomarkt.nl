import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../modules/staff/access/require-staff.ts';
import { CouponInput } from '../../../../workflows/customers/coupon-input.ts';
import type { SavedCoupon } from '../../../../workflows/customers/save-coupon.ts';
import {
    CouponQuestion,
    type FoundCoupons,
    readCoupons,
} from '../../../../workflows/customers/read/coupons.ts';
import { readAct } from '../../../../workflows/customers/staff-act.ts';
import { startMakingCoupon } from '../../../../workflows/customers/start-coupon.ts';
import { readBody } from '../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<FoundCoupons>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CouponMake);
    response.json(await readCoupons(scope, readBody(CouponQuestion, query)));
}

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedCoupon>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponMake);
    response.json(
        await startMakingCoupon(
            scope,
            { channel: Channel.Dashboard, person },
            readAct(CouponInput, body),
        ),
    );
}
