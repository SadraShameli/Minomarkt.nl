import type { MedusaContainer } from '@medusajs/framework/types';
import { defineCommand } from 'citty';
import { z } from 'zod';

import { FORMAT_ARGS, type Row, ui } from '~/cli/ui';
import { Page, PAGE_ARGS, show } from '~/cli/work';
import { STATE_TEXTS } from '~/telegram/screens/coupon';
import { readCouponNames } from '~/workflows/customers/check-coupon-change';
import type { CouponInput } from '~/workflows/customers/coupon-input';
import { conditionLines } from '~/workflows/customers/coupon-lines';
import {
    type CouponForStaff,
    CouponQuestion,
    readCoupons,
} from '~/workflows/customers/read/coupons';

async function conditionsOf(
    scope: MedusaContainer,
    coupon: CouponInput,
): Promise<string> {
    const names = await readCouponNames(scope, coupon);
    const conditions = { ...coupon.conditions, allowedEmails: [] };
    return conditionLines({ ...coupon, conditions }, names).join(' ');
}

async function rowOf(
    scope: MedusaContainer,
    { coupon, discount, isWelcomeNow, state, used }: CouponForStaff,
): Promise<Row> {
    return {
        code: coupon.code,
        korting: discount,
        staat: STATE_TEXTS[state],
        gebruikt: used,
        welkomstaanbieding: isWelcomeNow,
        'alleen voor zoveel adressen':
            coupon.conditions.allowedEmails.length > 0
                ? coupon.conditions.allowedEmails.length
                : null,
        voorwaarden: (await conditionsOf(scope, coupon)) || null,
    };
}

export const command = defineCommand({
    args: { ...FORMAT_ARGS, ...PAGE_ARGS },
    meta: {
        description: 'Show coupons with their state and use, 20 per page',
        name: 'list',
    },
    run: ({ args }) =>
        show(args, {
            input: z.object({ page: Page }),
            run: async (scope, { page }) => {
                const { coupons } = await readCoupons(
                    scope,
                    CouponQuestion.parse({ page }),
                );
                ui.rows(
                    await Promise.all(
                        coupons.map((coupon) => rowOf(scope, coupon)),
                    ),
                    args.format,
                );
            },
        }),
});
