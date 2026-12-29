import type { CartView } from '@minomarkt/shared/shapes/cart';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { act, render } from '@testing-library/react';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { CartEvent } from '~/features/cart/cart-wishes';
import { useLineFocus } from '~/features/cart/page/line-focus';

import { sampleLine } from '../sample-cart';

const { cartClient } = vi.hoisted(() => ({
    cartClient: {
        listen: vi.fn<(tell: (event: CartEvent) => void) => unknown>(),
    },
}));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ cartClient }),
}));
vi.mock('~/features/cart/server/cart-actions', () => ({}));
vi.mock('~/features/cart/page/line-controls', () => ({
    BIN_MARK: 'data-cart-bin',
}));

const WRAP = sampleLine('wrap', { name: 'Wrap', position: 0 });
const PIZZA = sampleLine('pizza', { name: 'Pizza', position: 1 });
const BOTH = { ...EXAMPLE_CART, lines: [WRAP, PIZZA] };
const ONLY_PIZZA = { ...EXAMPLE_CART, lines: [PIZZA] };

function Page({ cart }: { readonly cart: CartView }) {
    useLineFocus();
    return (
        <>
            <h1 id="cart-title" tabIndex={-1}>
                Winkelmandje
            </h1>
            <ul id="cart-lines">
                {cart.lines.map(({ id, name }) => (
                    <li key={id}>
                        <button data-cart-bin={id} type="button">
                            {name}
                        </button>
                    </li>
                ))}
            </ul>
            <input />
        </>
    );
}

function tell(event: CartEvent): void {
    const [listener] = cartClient.listen.mock.lastCall ?? [];
    assert(listener);
    act(() => {
        listener(event);
    });
}

function removed(after: CartView, before: CartView, lineId: string) {
    return {
        after,
        before,
        problem: null,
        wish: { kind: 'remove_line', lineId },
    } as const;
}

beforeEach(() => {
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

describe('the focus after a change', () => {
    it('goes to the next line, or to the title', () => {
        render(<Page cart={ONLY_PIZZA} />);
        tell(removed(ONLY_PIZZA, BOTH, 'wrap'));
        expect(document.activeElement?.textContent).toBe('Pizza');
        tell(removed(EXAMPLE_CART, ONLY_PIZZA, 'pizza'));
        expect(document.activeElement?.id).toBe('cart-title');
    });

    it('goes to a line that came back', () => {
        render(<Page cart={BOTH} />);
        tell({
            after: BOTH,
            before: {
                ...ONLY_PIZZA,
                removed: [{ key: 'old', name: 'Wrap', position: 0 }],
            },
            problem: null,
            wish: { kind: 'restore', removedKey: 'old' },
        });
        expect(document.activeElement?.textContent).toBe('Wrap');
    });

    it('stays when the customer is somewhere else', () => {
        const { container } = render(<Page cart={ONLY_PIZZA} />);
        const field = container.querySelector('input');
        field?.focus();
        tell(removed(ONLY_PIZZA, BOTH, 'wrap'));
        expect(document.activeElement).toBe(field);
    });

    it('stays after a refusal', () => {
        render(<Page cart={BOTH} />);
        tell({
            ...removed(BOTH, BOTH, 'wrap'),
            problem: { code: 'busy', values: {} },
        });
        expect(document.activeElement).toBe(document.body);
    });
});
