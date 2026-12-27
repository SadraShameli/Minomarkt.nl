import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { cloneElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Offer } from '~/features/cart/welcome/welcome-state';
import { WelcomeTicket } from '~/features/cart/welcome/welcome-ticket';

const { hasOrderedBefore, page } = vi.hoisted(() => {
    const page: { cart: CartView | null; isSignedIn: boolean } = {
        cart: null,
        isSignedIn: false,
    };
    return {
        hasOrderedBefore: vi.fn(),
        page,
    };
});

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ cart: page.cart }),
}));
vi.mock('~/features/cart/waiting-link', () => ({ CART_ADDRESS: '/cart/' }));
vi.mock('~/features/cart/welcome/ordered-before', () => ({
    hasOrderedBefore,
}));
vi.mock('~/features/menu', () => ({
    useVisitor: () => ({ isSignedIn: page.isSignedIn }),
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({
        children,
        render: shown,
    }: {
        children: ReactNode;
        render: ReactElement;
    }) => cloneElement(shown, {}, children),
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

async function show(): Promise<void> {
    await act(async () => {
        render(<WelcomeTicket offer={OFFER} order={ORDER} />);
        await Promise.resolve();
    });
}

async function pressCopy(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Kopieer' }));
        await vi.advanceTimersByTimeAsync(0);
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    page.cart = null;
    page.isSignedIn = false;
    writeText.mockResolvedValue(undefined);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('WelcomeTicket', () => {
    it('shows the code as it is typed, with its conditions', async () => {
        await show();
        expect(
            screen.getByText('Wordt automatisch toegepast in je winkelmandje.'),
        ).toBeDefined();
        expect(screen.getByText('Welkom10')).toBeDefined();
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(hasOrderedBefore).not.toHaveBeenCalled();
    });

    it('copies the code and reads the result out', async () => {
        await show();
        await pressCopy();
        expect(writeText).toHaveBeenCalledWith('Welkom10');
        expect(
            screen.getByRole('button', { name: 'Gekopieerd' }),
        ).toBeDefined();
        expect(screen.getByRole('status').textContent).toBe('Gekopieerd');

        await act(() => vi.advanceTimersByTimeAsync(2500));
        expect(screen.getByRole('button', { name: 'Kopieer' })).toBeDefined();
        expect(screen.getByRole('status').textContent).toBe('');
    });

    it('selects the code when copying is refused', async () => {
        writeText.mockRejectedValue(new Error('Not allowed'));
        await show();
        await pressCopy();
        expect(
            screen.getByRole('button', { name: 'Geselecteerd' }),
        ).toBeDefined();
    });

    it('says that the offer is in the cart already', async () => {
        page.cart = APPLIED;
        await show();
        expect(
            screen.getByText('De welkomstkorting zit al in je winkelmandje.'),
        ).toBeDefined();
        expect(screen.queryByRole('button')).toBeNull();
        expect(
            screen
                .getByRole('link', { name: 'Bekijk je winkelmandje' })
                .getAttribute('href'),
        ).toBe('/cart/');
    });

    it('is not for a customer who ordered before', async () => {
        page.isSignedIn = true;
        hasOrderedBefore.mockResolvedValue(true);
        await show();
        expect(
            screen.getByText(
                'De welkomstkorting geldt alleen voor je eerste online bestelling.',
            ),
        ).toBeDefined();
        expect(screen.queryByRole('list')).toBeNull();
        expect(
            screen.getByRole('link', { name: 'Kies je gerechten' }),
        ).toBeDefined();
    });
});
