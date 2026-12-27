import { randomUUID } from 'node:crypto';

import { Modules, PromotionStatus } from '@medusajs/framework/utils';
import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { CouponUseState } from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { COUPONS_MODULE } from '../../../apps/medusa/src/modules/coupons/index.ts';
import type { CouponsService } from '../../../apps/medusa/src/modules/coupons/service.ts';
import { SHOP_COUPONS } from '../../../apps/medusa/src/workflows/cart/check-coupon.ts';
import { CouponInput } from '../../../apps/medusa/src/workflows/customers/coupon-input.ts';
import {
    askMedusaCoupon,
    askMedusaCouponChange,
} from '../../../apps/medusa/src/workflows/customers/medusa-coupon.ts';
import { findCouponRow } from '../../../apps/medusa/src/workflows/customers/read/coupon-rows.ts';
import { readCoupon } from '../../../apps/medusa/src/workflows/customers/read/coupons.ts';
import {
    startChangingCoupon,
    startDeletingCoupon,
    startMakingCoupon,
    startStoppingCoupon,
} from '../../../apps/medusa/src/workflows/customers/start-coupon.ts';
import { type StartedShop, startShop } from '../start.ts';
import { makeStaff, problemOf, questionOf } from './invented-owner.ts';

let shop: StartedShop;
let coupons: CouponsService;
let owner: StaffPerson;

function newCode(): string {
    return `V${randomUUID().slice(0, 8).toUpperCase()}`;
}

function couponOf(changes: Record<string, unknown> = {}): CouponInput {
    return CouponInput.parse({
        code: newCode(),
        conditions: {
            allowedEmails: ['*@example.test'],
            maximumCents: null,
            maximumPieces: null,
            minimumCents: 1500,
            notCategoryIds: [],
            notDishIds: [],
            notWithOffers: false,
            onlyCategoryIds: [],
            onlyDishIds: [],
            standsAlone: true,
            timesInTotal: null,
            timesPerPerson: 1,
        },
        discount: { kind: DiscountKind.Percent, percentHundredths: 1000 },
        endsOn: null,
        startsOn: null,
        ...changes,
    });
}

function act() {
    return { channel: Channel.Dashboard, person: owner };
}

async function make(coupon: CouponInput): Promise<string> {
    const { code } = await questionOf(
        startMakingCoupon(shop.scope, act(), coupon),
    );
    const { id } = await startMakingCoupon(shop.scope, act(), {
        confirmation: code,
    });
    return id;
}

async function seenOf(id: string): Promise<string> {
    return (await readCoupon(shop.scope, id)).savedState;
}

async function change(id: string, coupon: CouponInput, switchOn = false) {
    const { code } = await questionOf(
        startChangingCoupon(shop.scope, act(), id, {
            coupon,
            seen: await seenOf(id),
            switchOn,
        }),
    );
    return startChangingCoupon(shop.scope, act(), id, { confirmation: code });
}

async function stop(id: string) {
    const { code } = await questionOf(
        startStoppingCoupon(shop.scope, act(), id, {}),
    );
    return startStoppingCoupon(shop.scope, act(), id, { confirmation: code });
}

function promotions(code: string) {
    return shop.scope
        .resolve(Modules.PROMOTION)
        .listPromotions({ code }, { relations: ['rules', 'rules.values'] });
}

beforeAll(async () => {
    shop = await startShop();
    coupons = shop.scope.resolve<CouponsService>(COUPONS_MODULE);
    owner = await makeStaff(shop.scope);
});

afterAll(() => shop?.stop());

describe('making a coupon', () => {
    it('keeps every field, and one rule in Medusa', async () => {
        const coupon = couponOf({
            endsOn: '2099-01-10',
            note: 'Verzonnen',
            startsOn: '2099-01-09',
        });
        const id = await make(coupon);
        expect(await findCouponRow(shop.scope, id)).toMatchObject({
            ...coupon,
            isOn: true,
        });
        const [promotion] = await promotions(coupon.code);
        expect(promotion?.limit).toBeNull();
        expect(promotion?.rules).toHaveLength(1);
        expect(promotion?.rules?.[0]).toMatchObject({
            attribute: SHOP_COUPONS,
            operator: 'in',
            values: [expect.objectContaining({ value: id })],
        });
        const [rule] = await coupons.listCouponRules({ promotion_id: id });
        expect(rule?.allowed_emails).not.toContain('example.test');
    });

    it('refuses a code in use, also in small letters', async () => {
        const coupon = couponOf();
        await make(coupon);
        const again = { ...coupon, code: coupon.code.toLowerCase() };
        const problem = await problemOf(
            startMakingCoupon(shop.scope, act(), CouponInput.parse(again)),
        );
        expect(problem).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'code' }] },
        });
    });

    it('lets one of two owners make the same code', async () => {
        const coupon = couponOf();
        const other = await makeStaff(shop.scope);
        const mine = await questionOf(
            startMakingCoupon(shop.scope, act(), coupon),
        );
        const theirs = await questionOf(
            startMakingCoupon(
                shop.scope,
                { ...act(), person: other },
                coupon,
            ),
        );
        const answers = await Promise.all([
            problemOf(
                startMakingCoupon(shop.scope, act(), {
                    confirmation: mine.code,
                }),
            ),
            problemOf(
                startMakingCoupon(
                    shop.scope,
                    { ...act(), person: other },
                    { confirmation: theirs.code },
                ),
            ),
        ]);
        expect(answers.filter((answer) => answer === null)).toHaveLength(1);
        expect(await promotions(coupon.code)).toHaveLength(1);
    });

    it.each([
        ['conditions.onlyDishIds', { onlyDishIds: ['prod_unknown'] }],
        ['conditions.notCategoryIds', { notCategoryIds: ['pcat_unknown'] }],
    ])('refuses an unknown choice at %s', async (field, conditions) => {
        const coupon = couponOf();
        const problem = await problemOf(
            startMakingCoupon(shop.scope, act(), {
                ...coupon,
                conditions: { ...coupon.conditions, ...conditions },
            }),
        );
        expect(problem).toMatchObject({ values: { fields: [{ field }] } });
    });

    it('leaves nothing after an error halfway', async () => {
        const coupon = couponOf();
        const { code } = await questionOf(
            startMakingCoupon(shop.scope, act(), coupon),
        );
        const fault = vi
            .spyOn(coupons, 'createCouponRules')
            .mockRejectedValue(new Error('Invented fault'));
        await expect(
            startMakingCoupon(shop.scope, act(), { confirmation: code }),
        ).rejects.toThrow();
        fault.mockRestore();
        expect(await promotions(coupon.code)).toEqual([]);
        expect(
            await shop.scope
                .resolve(Modules.PROMOTION)
                .listCampaigns({ name: coupon.code }),
        ).toEqual([]);
    });
});

describe('changing a coupon', () => {
    it('scenario 8: locks the code and the discount after the first use', async () => {
        const coupon = couponOf();
        const id = await make(coupon);
        await coupons.createCouponUses({
            order_id: `order_${randomUUID()}`,
            promotion_id: id,
            state: CouponUseState.Used,
        });
        const problem = await problemOf(
            startChangingCoupon(shop.scope, act(), id, {
                coupon: {
                    ...coupon,
                    code: newCode(),
                    discount: { amountCents: 500, kind: DiscountKind.Fixed },
                },
                seen: await seenOf(id),
                switchOn: false,
            }),
        );
        expect(problem).toMatchObject({
            values: {
                fields: [{ field: 'code' }, { field: 'discount' }],
            },
        });
        await change(id, {
            ...coupon,
            conditions: { ...coupon.conditions, minimumCents: 2000 },
        });
        const row = await findCouponRow(shop.scope, id);
        expect(row?.conditions.minimumCents).toBe(2000);
    });

    it('refuses a change of a coupon that another owner changed', async () => {
        const coupon = couponOf();
        const id = await make(coupon);
        const seen = await seenOf(id);
        const withNote = (note: string) => ({
            coupon: { ...coupon, note },
            seen,
            switchOn: false,
        });
        const { code } = await questionOf(
            startChangingCoupon(shop.scope, act(), id, withNote('Mijn')),
        );
        await change(id, { ...coupon, note: 'Van de ander' });
        const answers = [
            await problemOf(
                startChangingCoupon(shop.scope, act(), id, {
                    confirmation: code,
                }),
            ),
            await problemOf(
                startChangingCoupon(shop.scope, act(), id, withNote('Mijn')),
            ),
        ];
        expect(answers.map((answer) => answer?.code)).toEqual([
            ProblemCode.ChangedMeanwhile,
            ProblemCode.ChangedMeanwhile,
        ]);
        expect((await findCouponRow(shop.scope, id))?.note).toBe(
            'Van de ander',
        );
    });

    it('switches off and on again', async () => {
        const coupon = couponOf();
        const id = await make(coupon);
        await stop(id);
        const [stopped] = await promotions(coupon.code);
        expect(stopped?.status).toBe(PromotionStatus.INACTIVE);
        const again = await problemOf(
            startStoppingCoupon(shop.scope, act(), id, {}),
        );
        expect(again?.code).toBe(ProblemCode.AlreadyDone);
        await change(id, coupon, true);
        expect((await findCouponRow(shop.scope, id))?.isOn).toBe(true);
    });

    it('deletes only a coupon that nobody used', async () => {
        const id = await make(couponOf());
        const { code } = await questionOf(
            startDeletingCoupon(shop.scope, act(), id, {}),
        );
        await startDeletingCoupon(shop.scope, act(), id, {
            confirmation: code,
        });
        expect(await findCouponRow(shop.scope, id)).toBeNull();
        expect(
            await shop.scope
                .resolve<StaffService>(STAFF_MODULE)
                .listActionLogs({
                    action: StaffAction.CouponRemove,
                    result: ActionResult.Done,
                    subject: id,
                }),
        ).toHaveLength(1);

        const used = await make(couponOf());
        await coupons.createCouponUses({
            order_id: `order_${randomUUID()}`,
            promotion_id: used,
            state: CouponUseState.GivenBack,
        });
        const problem = await problemOf(
            startDeletingCoupon(shop.scope, act(), used, {}),
        );
        expect(problem?.code).toBe(ProblemCode.NotPossibleNow);
    });
});

describe("Medusa's own address", () => {
    it('changes nothing without our confirmation', async () => {
        const code = newCode();
        const body = {
            application_method: {
                allocation: 'across',
                currency_code: 'eur',
                target_type: 'items',
                type: 'percentage',
                value: 10,
            },
            code,
            type: 'standard',
        };
        await questionOf(askMedusaCoupon(shop.scope, act(), body));
        expect(await promotions(code)).toEqual([]);
        const problem = await problemOf(
            askMedusaCoupon(shop.scope, act(), { ...body, limit: 3 }),
        );
        expect(problem).toMatchObject({
            values: { fields: [{ field: 'limit' }] },
        });
    });

    it('keeps the conditions when only the state changes', async () => {
        const coupon = couponOf();
        const id = await make(coupon);
        const { lines } = await questionOf(
            askMedusaCouponChange(shop.scope, act(), id, {
                status: 'inactive',
            }),
        );
        expect(lines[0]).toBe(`Code: ${coupon.code}.`);
        expect((await findCouponRow(shop.scope, id))?.isOn).toBe(true);
    });
});
