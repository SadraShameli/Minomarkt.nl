import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CookieList } from '~/blocks/cookie-list/cookie-list';

const { readSettings } = vi.hoisted(() => ({ readSettings: vi.fn() }));

vi.mock('~/components/motion/fold-content', () => ({
    enterFoldContent: vi.fn(),
    FOLD_PART_MARK: 'data-fold-part',
}));
vi.mock('~/server/shop', () => ({ readSettings }));

const CART_COOKIES = [
    '__Host-mino_cart',
    'mino_cart_count',
    '__Host-mino_welcome',
];

function storedFor(period: string) {
    return screen
        .getAllByText(period)
        .map((cell) => cell.closest('tr')?.querySelector('th')?.textContent);
}

async function show(): Promise<void> {
    render(await CookieList());
}

beforeEach(() => {
    readSettings.mockReset();
});

describe('the days of the cart in the cookie list', () => {
    it('follow the two settings of the owner', async () => {
        readSettings.mockResolvedValue({
            ordering: { cartDays: 3, cartDaysAccount: 10 },
        });
        await show();
        expect(storedFor('3 dagen, met een account 10 dagen')).toEqual(
            CART_COOKIES,
        );
    });

    it('are the usual ones when the settings cannot be read', async () => {
        readSettings.mockResolvedValue({ code: 'busy', values: {} });
        await show();
        expect(storedFor('2 dagen, met een account 7 dagen')).toEqual(
            CART_COOKIES,
        );
    });
});
