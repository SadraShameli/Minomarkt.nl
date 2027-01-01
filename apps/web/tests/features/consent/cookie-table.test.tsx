import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { CookieTable } from '~/features/consent/cookie-table';
import { AS_LONG_AS_THE_CART, SERVICES } from '~/features/consent/services';
import { cartPeriod } from '~/lib/cart-period';
import { pages } from '~/lib/i18n/messages/nl/pages';

const CART_DAYS = { cartDays: 3, cartDaysAccount: 10 };

function foldOf(name: string): HTMLElement {
    const fold = document.querySelector<HTMLElement>(
        `[data-fold="${CSS.escape(name)}"]`,
    );
    if (!fold) {
        throw new Error(`No fold for ${name}`);
    }
    return fold;
}

describe('the cookie list', () => {
    it('has a fold per service with its use, sharing and values', () => {
        render(<CookieTable cartDays={CART_DAYS} />);
        const { periods, purposes, services } = pages.cookies;
        for (const { id, sharedWith, stored } of SERVICES) {
            const text = foldOf(id).textContent;
            expect(text).toContain(services[id].name);
            expect(text).toContain(services[id].use);
            expect(text).toContain(sharedWith ?? pages.cookies.notShared);
            for (const { name, period, purpose } of stored) {
                expect(text).toContain(name);
                expect(text).toContain(purposes[purpose]);
                expect(text).toContain(
                    period === AS_LONG_AS_THE_CART
                        ? cartPeriod(
                              CART_DAYS,
                              translatorIn(Locale.Dutch, 'common'),
                          )
                        : periods[period],
                );
            }
        }
    });

    it('says so when a service stores nothing', () => {
        render(<CookieTable cartDays={CART_DAYS} />);
        const text = foldOf('mollie').textContent;
        expect(text).toContain('plaatst geen cookies');
        expect(foldOf('mollie').querySelector('table')).toBeNull();
    });
});
