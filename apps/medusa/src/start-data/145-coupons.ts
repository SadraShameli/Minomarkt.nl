import type { ExecArgs } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { updateCampaignsWorkflow } from '@medusajs/medusa/core-flows';
import {
    type Coupon,
    CouponKind,
    coupons,
} from '@minomarkt/infra/start-data/data/coupons';
import {
    categories,
    type CategoryKey,
    type DishKey,
} from '@minomarkt/infra/start-data/data/dishes';
import { settings } from '@minomarkt/infra/start-data/data/settings';
import { DiscountKind } from '@minomarkt/money';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { StaffAct } from '../modules/staff/access/log-fault';
import { CouponWork } from '../workflows/customers/check-coupon-change';
import {
    type CouponDiscount,
    CouponInput,
} from '../workflows/customers/coupon-input';
import {
    type CouponRow,
    readCouponRows,
} from '../workflows/customers/read/coupon-rows';
import { runSaveCoupon } from '../workflows/customers/save-coupon';
import { startSaving } from '../workflows/settings/change-settings';
import { readOwnerSettings } from '../workflows/settings/read/owner-settings';
import { dateOf, pick, readDishIds, readOwner } from './example-shop';

type Container = ExecArgs['container'];

interface Subjects {
    readonly categoryIds: ReadonlyMap<CategoryKey, string>;
    readonly dishIds: ReadonlyMap<DishKey, string>;
}

const HUNDREDTHS = 100;
const MIDNIGHT = '00:00';

async function readCategoryIds(
    container: Container,
): Promise<Subjects['categoryIds']> {
    const rows = await container
        .resolve(Modules.PRODUCT)
        .listProductCategories(
            { handle: categories.map(({ address }) => address) },
            { select: ['handle', 'id'], take: categories.length },
        );
    return new Map(
        categories.flatMap(({ address, key }) => {
            const row = rows.find(({ handle }) => handle === address);
            return row ? [[key, row.id] as const] : [];
        }),
    );
}

function describeDiscount({ discount }: Coupon): CouponDiscount {
    switch (discount.kind) {
        case CouponKind.Percent: {
            return {
                kind: DiscountKind.Percent,
                percentHundredths: discount.percent * HUNDREDTHS,
            };
        }
        case CouponKind.Amount: {
            return {
                amountCents: discount.amountCents,
                kind: DiscountKind.Fixed,
            };
        }
        case CouponKind.AmountPerDish: {
            return {
                amountCents: discount.amountCents,
                kind: DiscountKind.PerProduct,
            };
        }
    }
}

function isOver({ endsAt }: Coupon): boolean {
    return endsAt !== null && endsAt.daysFromNow < 0;
}

function describeCoupon(
    coupon: Coupon,
    { categoryIds, dishIds }: Subjects,
): CouponInput {
    const { endsAt, startsAt } = coupon;
    return CouponInput.parse({
        code: coupon.code,
        conditions: {
            allowedEmails: coupon.allowedEmails,
            maximumCents: coupon.maximumCents,
            maximumPieces: coupon.maxItems,
            minimumCents: coupon.minimumCents,
            notCategoryIds: pick(categoryIds, coupon.notCategories),
            notDishIds: pick(dishIds, coupon.notDishes),
            notWithOffers: coupon.isNotWithOffers,
            onlyCategoryIds: pick(categoryIds, coupon.onlyCategories),
            onlyDishIds: pick(dishIds, coupon.onlyDishes),
            standsAlone: coupon.standsAlone,
            timesInTotal: coupon.timesInTotal,
            timesPerPerson: coupon.timesPerPerson,
        },
        discount: describeDiscount(coupon),
        endsOn: endsAt && !isOver(coupon) ? dayOf(dateOf(endsAt)) : null,
        isWelcome: coupon.isWelcomeOffer,
        note: coupon.noteForStaff,
        startsOn: startsAt && dayOf(dateOf(startsAt)),
    });
}

async function readRows(
    container: Container,
): Promise<ReadonlyMap<string, CouponRow>> {
    const rows = await readCouponRows(container, {
        code: coupons.map(({ code }) => code),
    });
    return new Map(rows.map((row) => [row.code, row]));
}

async function endInThePast(
    container: Container,
    { endsAt }: Coupon,
    row: CouponRow,
): Promise<void> {
    if (endsAt === null || row.campaignId === null || row.endsAt !== null) {
        return;
    }
    await updateCampaignsWorkflow(container).run({
        input: {
            campaignsData: [
                {
                    ends_at: momentOf(
                        addDays(dayOf(dateOf(endsAt)), 1),
                        MIDNIGHT,
                    ),
                    id: row.campaignId,
                },
            ],
        },
    });
}

async function ensureCoupons(
    container: Container,
    act: StaffAct,
): Promise<void> {
    const subjects = {
        categoryIds: await readCategoryIds(container),
        dishIds: await readDishIds(container),
    };
    const known = await readRows(container);
    for (const coupon of coupons.filter(({ code }) => !known.has(code))) {
        await runSaveCoupon(container, act, {
            coupon: describeCoupon(coupon, subjects),
            promotionId: null,
            work: CouponWork.Make,
        });
    }
}

async function endCoupons(container: Container, act: StaffAct): Promise<void> {
    const rows = await readRows(container);
    for (const coupon of coupons) {
        const row = rows.get(coupon.code);
        if (!row) {
            throw new Error(`The coupon ${coupon.code} was not made`);
        }
        if (isOver(coupon)) {
            await endInThePast(container, coupon, row);
        }
        if (!coupon.isOn && row.isOn) {
            await runSaveCoupon(container, act, {
                promotionId: row.promotionId,
                work: CouponWork.Stop,
            });
        }
    }
}

async function ensureWelcome(
    container: Container,
    { person }: StaffAct,
): Promise<void> {
    const { coupon: wanted, enabled } = settings.welcome;
    const { version } = await readOwnerSettings(
        container,
        SettingGroup.Welcome,
    );
    const code = coupons.find(({ key }) => key === wanted)?.code ?? '';
    const row = (await readRows(container)).get(code);
    if (version === null && row) {
        await startSaving(container, person, SettingGroup.Welcome, {
            content: { enabled, promotionId: row.promotionId },
            keys: {},
            version,
        });
    }
}

export default async function loadCoupons({
    container,
}: ExecArgs): Promise<void> {
    const act = {
        channel: Channel.Dashboard,
        person: await readOwner(container),
    };
    await ensureCoupons(container, act);
    await endCoupons(container, act);
    await ensureWelcome(container, act);
}
