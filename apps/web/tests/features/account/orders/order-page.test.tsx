import { Locale } from '@minomarkt/shared/values/locale';
import {
    EXAMPLE_PAGES,
    EXAMPLE_SETTINGS,
} from '@minomarkt/web/tests/features/order/example-settings';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { orderWordsIn } from '@minomarkt/web/tests/features/order/order-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OrderNotFound } from '~/features/account/orders/order-page';
import {
    OrderBody,
    OrderIntroduction,
} from '~/features/account/orders/order-parts';
import { showOrder } from '~/features/order/read-order';
import { STEP_PICTURES } from '~/features/order/server-pictures';
import type { UsableButton } from '~/features/order/shown-order';

vi.mock('~/features/order/order-buttons', () => ({
    OrderButtonItems: ({ buttons }: { buttons: readonly UsableButton[] }) =>
        buttons.map(({ label }) => (
            <button key={label} type="button">
                {label}
            </button>
        )),
}));
vi.mock('~/features/receipt', () => ({ ReceiptLinks: () => 'Bon' }));
vi.mock('~/features/account/server/actions', () => ({ endSession: vi.fn() }));
vi.mock('~/components/map/shop-map', () => ({ ShopMap: () => null }));
vi.mock('~/server/shop', () => ({}));
vi.mock('~/server/session', () => ({}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/order/shop-pages', () => ({}));

const TEXTS = {
    collector: 'Naam',
    lines: 'Jouw bestelling',
    note: 'Opmerking',
    phone: 'Telefoon',
    pickup: 'Afhalen',
    receipts: 'Bonnen',
    reviews: 'Beoordelen',
    reviewsText: 'Wat vond je ervan?',
};

describe.each(ORDER_EXAMPLES)('$name', ({ view }) => {
    it('shows the title, text and buttons of the private page', () => {
        const shown = showOrder({
            account: translatorIn(Locale.Dutch, 'account'),
            isSignedIn: true,
            order: { key: null, number: '1042' },
            pages: EXAMPLE_PAGES,
            settings: EXAMPLE_SETTINGS,
            view,
            words: orderWordsIn(Locale.Dutch),
        });
        render(
            <>
                <OrderIntroduction
                    back={null}
                    numberText="Bestelling #1042"
                    pictures={STEP_PICTURES}
                    shown={shown}
                />
                <OrderBody coin={null} shown={shown} texts={TEXTS} />
            </>,
        );
        expect(
            screen.getByRole('heading', { level: 1, name: shown.title }),
        ).toBeDefined();
        expect(screen.getAllByText(shown.text).length).toBeGreaterThan(0);
        for (const { label } of shown.buttons) {
            expect(
                screen.getAllByRole('button', { name: label }).length,
            ).toBeGreaterThan(0);
        }
    });
});

it('says the same for every order that is not yours', () => {
    render(<OrderNotFound showsPoints />);
    expect(
        screen.getByRole('heading', {
            level: 1,
            name: 'Bestelling niet gevonden',
        }),
    ).toBeDefined();
});
