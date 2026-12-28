import { Locale } from '@minomarkt/shared/values/locale';
import {
    EXAMPLE_PAGES,
    EXAMPLE_SETTINGS,
} from '@minomarkt/web/tests/features/order/example-settings';
import { ORDER_EXAMPLES } from '@minomarkt/web/tests/features/order/order-examples';
import { orderWordsIn } from '@minomarkt/web/tests/features/order/order-words-in';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { OrderNotFound } from '~/features/account/orders/order-page';
import {
    OwnOrder,
    OwnOrderOpening,
} from '~/features/account/orders/own-order';
import { showOrder } from '~/features/order/read-order';
import type { UsableButton } from '~/features/order/shown-order';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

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
vi.mock('~/server/shop', () => ({}));
vi.mock('~/server/session', () => ({}));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('~/features/order/shop-pages', () => ({}));

const ASKED = { number: '1042', owner: 'cus_1' };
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
            order: { key: null, number: ASKED.number },
            pages: EXAMPLE_PAGES,
            settings: EXAMPLE_SETTINGS,
            view,
            words: orderWordsIn(Locale.Dutch),
        });
        const client = createQueryClient();
        client.setQueryData(queryKeys.order('cus_1', '1042', 'nl'), shown);
        render(
            <WithQuery client={client}>
                <OwnOrderOpening
                    {...ASKED}
                    back={null}
                    numberText="Bestelling #1042"
                />
                <OwnOrder {...ASKED} texts={TEXTS} />
            </WithQuery>,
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
