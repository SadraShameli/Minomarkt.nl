import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import {
    type CouponChange,
    CouponWork,
    readCouponNames,
    requirePossible,
} from './check-coupon-change.ts';
import { CouponInput } from './coupon-input.ts';
import { couponLines } from './coupon-lines.ts';
import type { CouponRow } from './read/coupon-rows.ts';
import { runSaveCoupon, type SavedCoupon } from './save-coupon.ts';
import {
    type Confirmed,
    isConfirmed,
    logFault,
    type StaffAct,
} from './staff-act.ts';

export const ChangeCouponInput = z.strictObject({
    coupon: CouponInput,
    seen: z.string().min(1),
    switchOn: z.boolean().default(false),
});

export type ChangeCouponInput = z.infer<typeof ChangeCouponInput>;

const PreparedChange = z.discriminatedUnion('work', [
    z.object({
        coupon: CouponInput,
        promotionId: z.null(),
        work: z.literal(CouponWork.Make),
    }),
    z.object({
        coupon: CouponInput,
        promotionId: Id,
        seen: z.string().min(1),
        switchOn: z.boolean(),
        work: z.literal(CouponWork.Change),
    }),
    z.object({
        promotionId: Id,
        work: z.enum([CouponWork.Delete, CouponWork.Stop]),
    }),
]);

const ACTION_OF: Readonly<Record<CouponWork, StaffAction>> = {
    [CouponWork.Change]: StaffAction.CouponMake,
    [CouponWork.Delete]: StaffAction.CouponRemove,
    [CouponWork.Make]: StaffAction.CouponMake,
    [CouponWork.Stop]: StaffAction.CouponStop,
};

type AskedWork = Pick<CouponChange, 'promotionId' | 'work'>;

async function describe(
    scope: MedusaContainer,
    change: CouponChange,
    before: CouponRow | null,
): Promise<string[]> {
    switch (change.work) {
        case CouponWork.Make:
        case CouponWork.Change:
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
        case CouponWork.Stop:
            return [
                `Code: ${before?.code}.`,
                'Klanten kunnen deze code daarna niet meer gebruiken. Geplaatste bestellingen houden hun korting.',
            ];
        case CouponWork.Delete:
            return [
                `Code: ${before?.code}.`,
                'Deze code is nog nooit gebruikt en wordt helemaal gewist.',
            ];
    }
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
            : () =>
                  underSmallLock(scope, SmallLock.coupon(promotionId), save);
    return 'coupon' in change
        ? underSmallLock(
              scope,
              SmallLock.couponCode(change.coupon.code),
              saveUnderOwnLock,
          )
        : saveUnderOwnLock();
}

export function askCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    change: CouponChange,
    explanation: readonly string[] = [],
): Promise<never> {
    const action = ACTION_OF[change.work];
    const subject = change.promotionId;
    return logFault(scope, act, { action, subject }, async () => {
        const before = await requirePossible(scope, change);
        const lines = await describe(scope, change, before);
        return askConfirmation(
            scope,
            act.person,
            action,
            { ...change },
            [...lines, ...explanation],
            { subject },
        );
    });
}

async function confirmCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    asked: AskedWork,
    { confirmation }: Confirmed,
): Promise<SavedCoupon> {
    const action = ACTION_OF[asked.work];
    const change = PreparedChange.parse(
        await useConfirmation(scope, act.person, confirmation, {
            action,
            channel: act.channel,
        }),
    );
    const about = { action, subject: asked.promotionId };
    return logFault(scope, act, about, async () =>
        change.work === asked.work && change.promotionId === asked.promotionId
            ? carryOut(scope, act, change)
            : throwProblem(ProblemCode.NotFound, {}),
    );
}

export function startMakingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    body: Confirmed | CouponInput,
): Promise<SavedCoupon> {
    const asked = { promotionId: null, work: CouponWork.Make } as const;
    return isConfirmed(body)
        ? confirmCoupon(scope, act, asked, body)
        : askCoupon(scope, act, { ...asked, coupon: body });
}

export function startChangingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
    body: ChangeCouponInput | Confirmed,
): Promise<SavedCoupon> {
    const asked = { promotionId, work: CouponWork.Change } as const;
    return isConfirmed(body)
        ? confirmCoupon(scope, act, asked, body)
        : askCoupon(scope, act, { ...asked, ...body });
}

export function startStoppingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
    body: Confirmed | object,
): Promise<SavedCoupon> {
    const asked = { promotionId, work: CouponWork.Stop } as const;
    return isConfirmed(body)
        ? confirmCoupon(scope, act, asked, body)
        : askCoupon(scope, act, asked);
}

export function startDeletingCoupon(
    scope: MedusaContainer,
    act: StaffAct,
    promotionId: string,
    body: Confirmed | object,
): Promise<SavedCoupon> {
    const asked = { promotionId, work: CouponWork.Delete } as const;
    return isConfirmed(body)
        ? confirmCoupon(scope, act, asked, body)
        : askCoupon(scope, act, asked);
}
