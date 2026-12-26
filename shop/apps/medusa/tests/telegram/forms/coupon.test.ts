import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ShopContext } from '../../../src/telegram/context.ts';
import { couponForm, couponOf } from '../../../src/telegram/forms/coupon.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import {
    couponScreen,
    couponsScreen,
} from '../../../src/telegram/screens/coupon.ts';
import {
    type CouponForStaff,
    readCoupons,
} from '../../../src/workflows/customers/read/coupons.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock(
    '../../../src/workflows/customers/read/coupons.ts',
    async (importOriginal) => ({
        ...(await importOriginal<
            typeof import('../../../src/workflows/customers/read/coupons.ts')
        >()),
        readCoupons: vi.fn(),
    }),
);

const ANSWERS = {
    code: 'zomer10',
    discount: { percent: 12.5 },
    lastDay: '2099-12-31',
    minimum: 1500,
    times: null,
};
const found: CouponForStaff = {
    conditions: ['Minimaal bestelbedrag: € 15,00.', 'Niet met aanbiedingen.'],
    coupon: couponOf(ANSWERS),
    discount: '12,5%',
    id: 'promo_1',
    isWelcomeNow: false,
    madeAt: '2027-01-02T10:00:00.000Z',
    state: 'active',
    used: 3,
};
const context = {
    shop: { scope: {} as MedusaContainer },
} as ShopContext;

function check(key: string, value: string | number | object) {
    const field = couponForm.fields.find((one) => one.key === key);
    return field?.check?.(context, value as never, {});
}

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date('2027-01-09T12:00:00Z'),
        toFake: ['Date'],
    });
    vi.mocked(readCoupons).mockResolvedValue({ coupons: [found], total: 1 });
});

describe('the questions', () => {
    it.each([
        ['code', 'ZOMER10', 'bestaat al'],
        ['code', 'zomer10', 'bestaat al'],
        ['code', 'a b', '3 tot 32'],
        ['discount', { percent: 101 }, '1% tot 100%'],
        ['discount', { amountCents: 0 }, 'boven nul'],
        ['times', 0, 'boven nul'],
        ['lastDay', '2027-01-08', 'voorbij'],
        ['minimum', 0, 'boven nul'],
    ])('refuse a wrong %s at once', async (key, value, reason) => {
        expect(await check(key, value)).toContain(reason);
    });

    it.each([
        ['code', 'WINTER'],
        ['discount', { percent: 10 }],
        ['discount', { amountCents: 750 }],
        ['times', 100],
        ['lastDay', '2027-01-09'],
    ])('accept a good %s', async (key, value) => {
        expect(await check(key, value)).toBeNull();
    });
});

describe('the answers', () => {
    it('become one coupon', () => {
        expect(couponOf(ANSWERS)).toMatchObject({
            code: 'ZOMER10',
            conditions: { minimumCents: 1500, timesInTotal: null },
            discount: { kind: 'percent', percentHundredths: 1250 },
            endsOn: '2099-12-31',
        });
    });
});

describe('the screens', () => {
    it('list the codes with their state and use', () => {
        const text = toText(
            couponsScreen({ items: [found], page: 1, total: 1 }, false),
        );
        expect(text).toContain('ZOMER10 · 12,5% · 3× gebruikt');
        expect(text).toContain('Actief');
        expect(text).toContain('[Toon actieve codes]');
    });

    it('show every condition of one code', () => {
        const text = toText(couponScreen(found));
        for (const condition of found.conditions) {
            expect(text).toContain(condition);
        }
        expect(text).toContain('[Schakel uit]');
    });

    it.each([
        ['the welcome code', { isWelcomeNow: true }],
        ['a code that is off', { state: 'off' as const }],
        ['a code that expired', { state: 'expired' as const }],
    ])('give %s no button to switch off', (_, change) => {
        expect(toText(couponScreen({ ...found, ...change }))).not.toContain(
            '[Schakel uit]',
        );
    });
});
