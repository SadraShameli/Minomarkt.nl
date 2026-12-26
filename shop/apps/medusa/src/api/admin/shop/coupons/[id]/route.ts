import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import {
    type OpenedCoupon,
    readCoupon,
} from '../../../../../workflows/customers/read/coupons.ts';
import type { SavedCoupon } from '../../../../../workflows/customers/save-coupon.ts';
import {
    NothingElse,
    PageQuestion,
    readAct,
} from '../../../../../workflows/customers/staff-act.ts';
import {
    ChangeCouponInput,
    startChangingCoupon,
    startDeletingCoupon,
} from '../../../../../workflows/customers/start-coupon.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function GET(
    { auth_context: auth, params, query, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<OpenedCoupon>,
): Promise<void> {
    await requireStaff(scope, auth, StaffAction.CouponMake);
    const { page } = readBody(PageQuestion, query);
    response.json(await readCoupon(scope, readBody(Id, params.id), page));
}

export async function POST(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedCoupon>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponMake);
    response.json(
        await startChangingCoupon(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(ChangeCouponInput, body),
        ),
    );
}

export async function DELETE(
    { auth_context: auth, body, params, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse<SavedCoupon>,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.CouponRemove);
    response.json(
        await startDeletingCoupon(
            scope,
            { channel: Channel.Dashboard, person },
            readBody(Id, params.id),
            readAct(NothingElse, body ?? {}),
        ),
    );
}
