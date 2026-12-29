import { amountText } from '@minomarkt/shared/amounts';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { CartAnswer } from '~/features/cart/cart-answer';
import type { CartEvent } from '~/features/cart/cart-wishes';
import { CartScreen } from '~/features/cart/page/cart-screen';

import { sampleLine } from '../sample-cart';

const { measureCartPage, state, cartClient } = vi.hoisted(() => {
    const start: { shown: CartView | null } = { shown: null };
    return {
        measureCartPage: vi.fn(),
        state: {
            ...start,
            count: 0,
            isChanging: false,
            hasFailed: false,
            isKnown: true,
            isReading: false,
            orderAddress: null as string | null,
        },
        cartClient: {
            listen: vi.fn<(tell: (event: CartEvent) => void) => unknown>(),
            readAgain: vi.fn(),
            standOnPageOf: vi.fn(),
            open: vi.fn(),
        },
    };
});

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ ...state, cartClient }),
}));
vi.mock('~/features/cart/measure-cart', () => ({ measureCartPage }));
vi.mock('~/components/messages/arrived-messages', () => ({
    ArrivedMessages: () => null,
}));
vi.mock('~/features/cart/page/cart-bar', () => ({
    CartBar: () => <p>De balk</p>,
}));
vi.mock('~/features/cart/page/cart-extras', () => ({
    CartExtras: () => <p>Lekker erbij</p>,
    CartFavourites: () => <p>Favorieten</p>,
}));
vi.mock('~/features/cart/page/cart-notices', () => ({
    CartNotices: () => null,
}));
vi.mock('~/features/cart/page/empty-cart', () => ({
    EmptyCart: () => <h1>Je winkelmandje is leeg</h1>,
}));
vi.mock('~/features/cart/page/line-focus', async (load) => ({
    ...(await load<object>()),
    useLineFocus: vi.fn(),
}));
vi.mock('~/features/cart/page/line-list', () => ({
    LineList: () => <p>De regels</p>,
}));
vi.mock('~/features/cart/page/overview', () => ({
    Overview: () => <p>Overzicht</p>,
}));

const FILLED: CartView = {
    ...EXAMPLE_CART,
    count: 3,
    lines: [sampleLine('one', { pieces: 3 })],
};

function kept(cart: CartView): CartAnswer {
    return { kept: { cart, keptUntil: 0 }, problem: null };
}

const NO_CART: CartAnswer = { kept: null, problem: null };
const UNREACHABLE: CartAnswer = {
    kept: undefined,
    problem: { code: 'busy', values: {} },
};

function show(loaded: CartAnswer, showsExtras = true): string {
    state.isKnown = loaded.kept !== undefined;
    return render(
        <CartScreen
            contactAddress="/contact/"
            customerId="cus_1"
            depositMode="off"
            favourites={[]}
            introduction="Klopt alles?"
            loaded={loaded}
            orderUrl="/producten/"
            reopensAt={null}
            showsExtras={showsExtras}
            showsPickupNote={false}
            title="Winkelmandje"
            toldCoupons={[]}
            trail={[]}
        />,
    ).container.textContent;
}

beforeEach(() => {
    Object.assign(state, {
        shown: null,
        count: 0,
        hasFailed: false,
        isChanging: false,
        isReading: false,
        orderAddress: null,
    });
    cartClient.listen.mockReturnValue(() => undefined);
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
        run();
        return 0;
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('CartScreen', () => {
    it('shows no fault while the first dish is on its way', () => {
        Object.assign(state, { count: 1, isChanging: true });
        const text = show(NO_CART);
        expect(text).toContain('Je winkelmandje is leeg');
        expect(text).not.toContain('Er ging iets mis');
    });

    it('tells the cart whose page it is', () => {
        show(NO_CART);
        expect(cartClient.standOnPageOf).toHaveBeenCalledExactlyOnceWith(
            'cus_1',
        );
    });

    it('shows a filled cart', () => {
        state.shown = FILLED;
        const text = show(kept(FILLED));
        for (const part of [
            '3 producten',
            'Klopt alles?',
            'De regels',
            'Overzicht',
            'Lekker erbij',
            'Verder winkelen',
        ]) {
            expect(text).toContain(part);
        }
        expect(text).not.toContain('Favorieten');
        expect(cartClient.open).toHaveBeenCalledOnce();
        expect(measureCartPage).toHaveBeenCalledExactlyOnceWith(FILLED);
    });

    it('keeps the favourites until the shop knows the extras', () => {
        state.shown = { ...FILLED, keptUntil: '' };
        const text = show(NO_CART);
        expect(text).toContain('De regels');
        expect(text).toContain('Favorieten');
        expect(text).not.toContain('Lekker erbij');
    });

    it('leaves the extras out when the owner wants that', () => {
        state.shown = FILLED;
        expect(show(kept(FILLED), false)).not.toContain('Lekker erbij');
    });

    it.each([
        ['no cart', NO_CART, null],
        ['a cart without dishes', kept(EXAMPLE_CART), EXAMPLE_CART],
    ])('shows the empty cart for %s', (_, loaded, cart) => {
        state.shown = cart && { ...cart, count: 0 };
        const text = show(loaded);
        expect(text).toContain('Je winkelmandje is leeg');
        expect(text).toContain('Favorieten');
        expect(text).not.toContain('De balk');
        expect(measureCartPage).not.toHaveBeenCalled();
    });

    it('shows soft shapes while the cart is read', () => {
        state.isReading = true;
        const text = show(UNREACHABLE);
        expect(document.querySelector('[data-slot="skeleton"]')).not.toBeNull();
        expect(text).not.toContain('leeg');
    });

    it('offers a link instead of waiting for ever without scripts', () => {
        state.isReading = true;
        show(UNREACHABLE);
        expect(
            screen
                .getByRole('link', { name: 'Probeer het opnieuw' })
                .getAttribute('href'),
        ).toBe('/winkelmandje/');
    });

    it('offers another try when the cart cannot be read', () => {
        Object.assign(state, { count: 3, hasFailed: true });
        show(UNREACHABLE);
        fireEvent.click(
            screen.getByRole('button', { name: 'Probeer het opnieuw' }),
        );
        expect(cartClient.readAgain).toHaveBeenCalledOnce();
    });

    it('links to an order that was placed in another tab', () => {
        const address = '/afrekenen/bestelling-ontvangen/1042/?code=test';
        state.orderAddress = address;
        expect(show(NO_CART)).toContain('Je winkelmandje is leeg');
        expect(
            screen
                .getByRole('link', { name: 'Bekijk je bestelling' })
                .getAttribute('href'),
        ).toBe('/afrekenen/bestelling-ontvangen/1042/?code=test');
    });

    it('reads the new number and total out', () => {
        state.shown = FILLED;
        show(kept(FILLED));
        const [listener] = cartClient.listen.mock.lastCall ?? [];
        assert(listener);
        act(() => {
            listener({
                after: {
                    ...FILLED,
                    amounts: {
                        ...FILLED.amounts,
                        total: { ...FILLED.amounts.total, netCents: 3150 },
                    },
                },
                before: FILLED,
                problem: null,
                wish: {
                    change: { lineId: 'one', pieces: 3 },
                    kind: 'change_line',
                },
            });
        });
        expect(
            screen.getByText(
                `Winkelmandje bijgewerkt: 3 producten, Totaal ${amountText(3150)}`,
                { normalizer: (text) => text },
            ),
        ).toBeDefined();
    });
});
