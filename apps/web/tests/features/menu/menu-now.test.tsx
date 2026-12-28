import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { MenuNowPlace, useDishNow } from '~/features/menu/menu-now';

const { askMenuNow } = vi.hoisted(() => ({ askMenuNow: vi.fn() }));

vi.mock('~/features/menu/ask-menu-now', () => ({ askMenuNow }));

const DISH = sampleDish('kapsalon', { priceCents: 900 });

function Price() {
    return <p>{useDishNow(DISH).priceCents}</p>;
}

function show(): void {
    render(
        <WithQuery>
            <MenuNowPlace ids={[DISH.id]}>
                <Price />
            </MenuNowPlace>
        </WithQuery>,
    );
}

beforeEach(() => {
    askMenuNow.mockReset();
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
