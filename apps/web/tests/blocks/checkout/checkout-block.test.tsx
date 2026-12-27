import {
    blockOf,
    NO_SEARCH,
    openPage,
} from '@minomarkt/web/tests/views/page';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';

import { CheckoutOnOtherPage } from '~/blocks/checkout/checkout';
import { useCheckoutParts } from '~/features/checkout/checkout-parts';
import { BlockPlace } from '~/views/types';

vi.mock('~/components/part-messages', () => ({
    PartMessages: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('~/features/checkout/checkout-screen', () => ({
    CheckoutScreen: function Screen({ title }: { title: string }) {
        useCheckoutParts();
        return <h1>{title}</h1>;
    },
}));

it('shows the checkout on a page without the layout of the checkout', () => {
    const block = blockOf('checkout', { text: '', title: 'Afrekenen' });
    render(
        <CheckoutOnOtherPage
            block={block}
            page={openPage({ blocks: [block] })}
            place={BlockPlace.Whole}
            searchParams={NO_SEARCH}
        />,
    );
    expect(screen.getByRole('heading').textContent).toBe('Afrekenen');
});
