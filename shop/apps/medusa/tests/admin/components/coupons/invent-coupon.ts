import type { OpenedCoupon } from '../../../../src/admin/components/coupons/read-coupons.ts';

export const ERASED = 'a'.repeat(64);

type StoredCoupon = OpenedCoupon['coupon'];

export function inventStored(
    changes: Partial<StoredCoupon> = {},
    conditions: Partial<StoredCoupon['conditions']> = {},
): StoredCoupon {
    return {
        code: 'PROEF10',
        conditions: {
            allowedEmails: [],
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
            ...conditions,
        },
        discount: { kind: 'percent', percentHundredths: 1000 },
        endsOn: null,
        isWelcome: false,
        note: '',
        startsOn: null,
        ...changes,
    };
}

export function inventCoupon(
    changes: Partial<OpenedCoupon> = {},
): OpenedCoupon {
    return {
        conditions: ['Minimaal bestelbedrag: €15,00.'],
        coupon: inventStored(),
        discount: '10%',
        id: 'promo_1',
        isUsed: false,
        isWelcomeNow: false,
        madeAt: '2027-01-02T12:00:00.000Z',
        savedState: 'seen_1',
        state: 'active',
        used: 0,
        uses: [],
        usesTotal: 0,
        ...changes,
    };
}
