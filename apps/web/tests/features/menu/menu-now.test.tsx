import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import {
    ItemsNowPlace,
    MenuNowPlace,
    useDishNow,
} from '~/features/menu/menu-now';

const { askItemsNow, askMenuNow } = vi.hoisted(() => ({
    askItemsNow: vi.fn(),
    askMenuNow: vi.fn(),
}));

vi.mock('~/features/menu/ask-menu-now', () => ({ askItemsNow, askMenuNow }));

const DISH = sampleDish('kapsalon', { priceCents: 900 });

function Price() {
    return <p>{useDishNow(DISH).priceCents}</p>;
}

function show(): void {
    render(
        <WithQuery>
            <MenuNowPlace>
                <ItemsNowPlace ids={[DISH.id]}>
                    <Price />
                </ItemsNowPlace>
            </MenuNowPlace>
        </WithQuery>,
    );
}

beforeEach(() => {
    askItemsNow.mockReset().mockReturnValue(new Promise(() => undefined));
    askMenuNow.mockReset().mockReturnValue(new Promise(() => undefined));
});

it('shows the price of the page at once, and the one of now in its place', async () => {
    const answer = Promise.withResolvers<object>();
    askMenuNow.mockReturnValue(answer.promise);
    show();
    expect(screen.getByText('900')).toBeTruthy();
    answer.resolve({ dishes: [{ ...DISH, priceCents: 1000 }], packages: [] });
    expect(await screen.findByText('1000')).toBeTruthy();
});

it('keeps the price of the page when the shop does not answer', async () => {
    askMenuNow.mockRejectedValue(new Error('The site got status 503.'));
    show();
    await vi.waitFor(() => {
        expect(askMenuNow).toHaveBeenCalledOnce();
    });
    expect(screen.getByText('900')).toBeTruthy();
});

it('believes the answer for the opened dish more than the list', async () => {
    askMenuNow.mockResolvedValue({
        dishes: [{ ...DISH, priceCents: 1000 }],
        packages: [],
    });
    const opened = Promise.withResolvers<object>();
    askItemsNow.mockReturnValue(opened.promise);
    show();
    expect(await screen.findByText('1000')).toBeTruthy();
    opened.resolve({ dishes: [{ ...DISH, priceCents: 1100 }], packages: [] });
    expect(await screen.findByText('1100')).toBeTruthy();
});
