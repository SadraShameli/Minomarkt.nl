import type { MedusaContainer } from '@medusajs/framework/types';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock, underSmallLock } from '~/lib/locks';
import {
    askOrRun,
    type Confirmed,
    isConfirmed,
} from '~/modules/staff/access/ask-or-run';
import { readQuestion } from '~/modules/staff/access/confirm';
import type { StaffAct } from '~/modules/staff/access/log-fault';

import {
    type CouponChange,
    readCouponNames,
    requirePossible,
} from './check-coupon-change.ts';
import { CouponInput, CouponWork } from './coupon-input.ts';
import { couponLines } from './coupon-lines.ts';
import type { CouponRow } from './read/coupon-rows.ts';
import { runSaveCoupon, type SavedCoupon } from './save-coupon.ts';

export const ChangeCouponInput = z.discriminatedUnion('work', [
    z.strictObject({
        coupon: CouponInput,
        seen: z.string().min(1),
        switchOn: z.boolean().default(false),
        work: z.literal(CouponWork.Change),
    }),
    z.strictObject({ work: z.enum([CouponWork.Delete, CouponWork.Stop]) }),
]);

export type ChangeCouponInput = z.infer<typeof ChangeCouponInput>;

const ACTION_OF: Readonly<Record<ChangeCouponInput['work'], StaffAction>> = {
    [CouponWork.Change]: StaffAction.CouponMake,
    [CouponWork.Delete]: StaffAction.CouponRemove,
    [CouponWork.Stop]: StaffAction.CouponStop,
};

async function describe(
    scope: MedusaContainer,
    change: CouponChange,
    before: CouponRow | null,
): Promise<string[]> {
    switch (change.work) {
        case CouponWork.Make:
        case CouponWork.Change: {
            return [
                ...couponLines(
                    change.coupon,
                    await readCouponNames(scope, change.coupon),
                ),
                ...(change.work === CouponWork.Change &&
                change.switchOn &&
                before?.isOn === false
                    ? ['De code gaat weer aan.']
                    : []),
            ];
        }
        case CouponWork.Stop: {
            return [
                `Code: ${before?.code}.`,
                'Klanten kunnen deze code daarna niet meer gebruiken. Geplaatste bestellingen houden hun korting.',
            ];
        }
        case CouponWork.Delete: {
            return [
                `Code: ${before?.code}.`,
                'Deze code is nog nooit gebruikt en wordt helemaal gewist.',
            ];
        }
    }
}

async function linesOf(
    scope: MedusaContainer,
    change: CouponChange,
): Promise<string[]> {
    return describe(scope, change, await requirePossible(scope, change));
}

export function carryOut(
    scope: MedusaContainer,
    act: StaffAct,
    change: CouponChange,
): Promise<SavedCoupon> {
    const save = (): Promise<SavedCoupon> => runSaveCoupon(scope, act, change);
    const { promotionId } = change;
    const saveUnderOwnLock =
        promotionId === null
            ? save
            : () => underSmallLock(scope, SmallLock.coupon(promotionId), save);
    return 'coupon' in change
        ? underSmallLock(
              scope,
              SmallLock.couponCode(change.coupon.code),
              saveUnderOwnLock,
          )
        : saveUnderOwnLock();
}

async function actionOf(
    scope: MedusaContainer,
    body: ChangeCouponInput | Confirmed,
): Promise<StaffAction> {
    if (!isConfirmed(body)) {
        return ACTION_OF[body.work];
    }
    const question = await readQuestion(scope, body.confirmation);
    return (
        Object.values(ACTION_OF).find(
            (action) => action === question?.action,
        ) ?? StaffAction.CouponMake
    );
}

export function startMakingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    body: Confirmed | CouponInput,
): Promise<SavedCoupon> {
    const making = { promotionId: null, work: CouponWork.Make } as const;
    return askOrRun(scope, act, body, {
        action: StaffAction.CouponMake,
        ask: async (coupon) => ({
            content: { coupon },
            lines: await linesOf(scope, { ...making, coupon }),
        }),
        content: z.object({ coupon: CouponInput }),
        run: ({ coupon }) => carryOut(scope, act, { ...making, coupon }),
        subject: null,
    });
}

export async function startChangingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
    body: ChangeCouponInput | Confirmed,
): Promise<SavedCoupon> {
    return askOrRun(scope, act, body, {
        action: await actionOf(scope, body),
        ask: async (change) => ({
            content: { change, promotionId },
            lines: await linesOf(scope, { ...change, promotionId }),
        }),
        content: z.object({
            change: ChangeCouponInput,
            promotionId: z.literal(promotionId),
        }),
        run: ({ change }) => carryOut(scope, act, { ...change, promotionId }),
        subject: promotionId,
    });
}
