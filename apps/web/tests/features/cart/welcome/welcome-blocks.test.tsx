import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { cloneElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WelcomeGift } from '~/features/cart/welcome/welcome-gift';
import type { Offer } from '~/features/cart/welcome/welcome-state';
import { WelcomeTag } from '~/features/cart/welcome/welcome-tag';

const { hasOrderedBefore, page } = vi.hoisted(() => {
    const page: { cart: CartView | null; customerId: string | null } = {
        cart: null,
        customerId: null,
    };
    return {
        hasOrderedBefore: vi.fn(),
        page,
    };
});

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ cart: page.cart }),
}));
vi.mock('~/features/cart/welcome/ordered-before', () => ({
    hasOrderedBefore,
}));
vi.mock('~/features/menu', () => ({
    useVisitor: () => ({ customerId: page.customerId }),
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({
        children,
        render: shown,
    }: {
        children: ReactNode;
        render?: ReactElement;
    }) => cloneElement(shown ?? <div />, {}, children),
}));

const OFFER: Offer = {
    amountCents: null,
    code: 'Welkom10',
    enabled: true,
    endsOn: null,
    minimumCents: 1500,
    percentHundredths: 1000,
};
const ORDER = { title: 'Kies je gerechten', url: '/menu/' };
const APPLIED: CartView = {
    ...EXAMPLE_CART,
    welcome: { applied: true, remembered: true },
};

const writeText = vi.fn();

const BLOCKS = [
    { Block: WelcomeGift, copy: 'Scheur af en kopieer', name: 'ticket' },
    { Block: WelcomeTag, copy: 'Kopieer de code', name: 'tag' },
] as const;

type Block = (typeof BLOCKS)[number]['Block'];

async function show(Block: Block): Promise<void> {
    await act(async () => {
        render(<Block amount="10%" offer={OFFER} order={ORDER} />);
        await Promise.resolve();
    });
}

async function press(name: string): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
        await vi.advanceTimersByTimeAsync(0);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    page.cart = null;
    page.customerId = null;
    writeText.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe.each(BLOCKS)('the welcome $name', ({ Block, copy }) => {
    it('shows the code as it is typed, with its conditions', async () => {
        await show(Block);
        expect(screen.getByText('Welkom10')).toBeDefined();
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(hasOrderedBefore).not.toHaveBeenCalled();
    });

    it('copies the code and reads the result out', async () => {
        await show(Block);
        await press(copy);
        expect(writeText).toHaveBeenCalledWith('Welkom10');
        expect(
            screen.getByRole('button', { name: 'Gekopieerd' }),
        ).toBeDefined();
        expect(screen.getByRole('status').textContent).toBe('Gekopieerd');

        await act(() => vi.advanceTimersByTimeAsync(2500));
        expect(screen.getByRole('button', { name: copy })).toBeDefined();
        expect(screen.getByRole('status').textContent).toBe('');
    });

    it('selects the code when copying is refused', async () => {
        writeText.mockRejectedValue(new Error('Not allowed'));
        await show(Block);
        await press(copy);
        expect(
            screen.getByRole('button', { name: 'Geselecteerd' }),
        ).toBeDefined();
    });

    it('says that the offer is in the cart already', async () => {
        page.cart = APPLIED;
        await show(Block);
        expect(
            screen.getByText('De welkomstkorting zit al in je winkelmandje.'),
        ).toBeDefined();
        expect(screen.queryByRole('button')).toBeNull();
        expect(
            screen
                .getByRole('link', { name: 'Bekijk je winkelmandje' })
                .getAttribute('href'),
        ).toBe('/winkelmandje/');
    });

    it('is not for a customer who ordered before', async () => {
        page.customerId = 'cus_1';
        hasOrderedBefore.mockResolvedValue(true);
        await show(Block);
        expect(
            screen.getByText(
                'De welkomstkorting geldt alleen voor je eerste online bestelling.',
            ),
        ).toBeDefined();
        expect(screen.queryByText('Welkom10')).toBeNull();
        expect(
            screen.getByRole('link', { name: 'Kies je gerechten' }),
        ).toBeDefined();
    });
});
