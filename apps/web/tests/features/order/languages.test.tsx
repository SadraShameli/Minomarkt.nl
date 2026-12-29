import { localizedPath } from '@minomarkt/shared/locale-path';
import {
    Direction,
    directionOf,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { orderState } from '~/features/order/order-state';
import { showOrder } from '~/features/order/read-order';
import { messagesIn } from '~/lib/i18n/messages';

import { EXAMPLE_PAGES, EXAMPLE_SETTINGS } from './example-settings';
import { mixedOrder } from './mixed-order';
import { ORDER_EXAMPLES } from './order-examples';
import { OrderParts } from './order-parts-of-page';
import { orderWordsIn } from './order-words-in';

const PHONE = '020 000 1042';
const UNFINISHED = /[{}]|\b(?:order|common)\.\p{L}/u;

vi.mock('~/server/shop', () => ({}));
vi.mock('~/server/session', () => ({}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/order/shop-pages', () => ({}));
vi.mock('~/features/order-again', () => ({
    OrderAgainButton: ({ children }: PropsWithChildren) => (
        <button type="button">{children}</button>
    ),
}));
vi.mock('~/components/map/shop-map', () => ({ ShopMap: () => null }));
vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: PropsWithChildren) => children,
}));

describe.each(LOCALES)('an order in %s', (locale) => {
    const words = orderWordsIn(locale);
    const { titles } = messagesIn(locale).order;

    it.each(ORDER_EXAMPLES)('says how it stands: $name', ({ view }) => {
        const { buttons, extras, steps, text, title } = orderState(view, {
            ...words,
            isSignedIn: false,
            phone: PHONE,
            pointsAreOn: true,
            ways: { confirmsByMail: true, confirmsBySms: false },
        });
        const shown = [
            title,
            text,
            ...buttons.map(({ label }) => label),
            ...extras.map((extra) => extra.text),
            ...steps.map(({ label }) => label),
        ];
        expect(Object.values(titles)).toContain(title);
        for (const one of shown) {
            expect(one).not.toBe('');
            expect(one).not.toMatch(UNFINISHED);
        }
    });

    it('is a whole page', () => {
        const shown = showOrder({
            account: translatorIn(locale, 'account'),
            isSignedIn: true,
            order: { key: 'invented-key-1', number: '1001' },
            pages: EXAMPLE_PAGES,
            settings: EXAMPLE_SETTINGS,
            view: {
                ...mixedOrder(),
                contact: { ...mixedOrder().contact, email: null },
                messagesBy: null,
            },
            words,
        });
        const { container } = render(
            withMessages(locale, <OrderParts isSignedIn shown={shown} />),
        );
        const { amounts } = messagesIn(locale).common;
        expect(container.textContent).toContain(amounts.subtotal);
        expect(container.textContent).toContain(amounts.total);
        expect(container.textContent).not.toMatch(/[{}]/);
        expect(shown.spoken).not.toMatch(UNFINISHED);
        const address = localizedPath(
            '/afrekenen/bestelling-ontvangen/1001/?code=invented-key-1',
            locale,
        );
        expect(container.textContent).toContain(
            `https://shop.example.test${address}`,
        );
    });

    it('keeps the phone number together from right to left', () => {
        const example = ORDER_EXAMPLES.find(({ row }) => row === 5);
        if (example === undefined) {
            throw new Error('There is no example of row 5');
        }
        const { text } = orderState(example.view, {
            ...words,
            isSignedIn: false,
            phone: PHONE,
            pointsAreOn: false,
            ways: { confirmsByMail: true, confirmsBySms: false },
        });
        expect(text).toContain(
            directionOf(locale) === Direction.RightToLeft
                ? `\u2066${PHONE}\u2069`
                : PHONE,
        );
    });
});
