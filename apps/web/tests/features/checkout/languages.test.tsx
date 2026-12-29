import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { sampleLine } from '@minomarkt/web/tests/features/cart/sample-cart';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { MemberPoints } from '~/features/cart/page/points-summary';
import { PickupPart } from '~/features/checkout/pickup-part';
import { Summary } from '~/features/checkout/summary';
import { SummaryDishes } from '~/features/checkout/summary-dishes';
import { messagesIn } from '~/lib/i18n/messages';

import { EXAMPLE_CART } from './example-cart';
import { EXAMPLE_PICKUP, TODAY } from './example-pickup';

vi.mock('~/features/cart', () => ({
    AmountLines: () => null,
    CouponForm: () => null,
    GuestPoints: () => null,
    MemberPoints: () => null,
}));
vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ isWaiting: false, cartClient: {} }),
}));
vi.mock('~/features/checkout/ask-checkout', () => ({
    askCheckoutNow: vi.fn(),
}));
vi.mock('~/features/checkout/checkout-parts', () => ({
    CheckoutSection: ({
        children,
        title,
    }: {
        children: ReactNode;
        title: string;
    }) => (
        <>
            <h2>{title}</h2>
            {children}
        </>
    ),
}));

function textIn(locale: Locale, children: ReactNode): string {
    return render(withMessages(locale, children)).container.textContent;
}

describe.each(LOCALES)('the checkout in %s', (locale) => {
    const { checkout } = messagesIn(locale);

    it('names the parts, the day and the time that is gone', () => {
        const text = textIn(
            locale,
            <PickupPart
                chosen={{ day: TODAY, end: '18:15', start: '18:00' }}
                contactUrl="/bezoek/"
                note={{}}
                noteFault={null}
                onChoose={vi.fn()}
                pickup={EXAMPLE_PICKUP}
                preorder={null}
                timeBefore={null}
                timeFault={null}
            />,
        );
        expect(text).toContain(checkout.pickup.title);
        expect(text).toContain(checkout.pickup.timeChoice);
        expect(text).toContain('18:00–18:15');
        expect(text).not.toMatch(/[{}]/);
    });

    it('sums up the order', () => {
        const text = textIn(
            locale,
            <>
                <Summary cart={EXAMPLE_CART} faults={[]} />
                <SummaryDishes
                    cart={{ lines: [sampleLine('one')], packages: [] }}
                />
            </>,
        );
        expect(text).toContain(checkout.summary.title);
        expect(text).toContain('1× Kapsalon');
        expect(text).not.toMatch(/[{}]/);
    });

    it('tells about the points with all numbers', () => {
        const text = textIn(
            locale,
            <MemberPoints
                cart={{
                    points: {
                        balance: 38,
                        earned: 18,
                        earnedCents: 90,
                        needed: 12,
                        neededForCents: 250,
                        signedIn: true,
                        spendable: 38,
                        spendableCents: 190,
                        spent: 0,
                    },
                }}
            />,
        );
        for (const number of ['18', '12', '38']) {
            expect(text).toContain(number);
        }
        expect(text).not.toMatch(/[{}<>]/);
    });
});
