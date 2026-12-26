import type { CartLine } from '@minomarkt/shared/shapes/cart';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartEvent } from '~/features/cart/cart-wishes';
import { LineList } from '~/features/cart/page/line-list';

import { EXAMPLE_CART } from '../../checkout/example-cart';
import { sampleLine } from '../sample-cart';

const { store } = vi.hoisted(() => ({
    store: { change: vi.fn(), listen: vi.fn() },
}));

vi.mock('~/features/cart/cart-provider', () => ({
    useCart: () => ({ store }),
}));
vi.mock('~/features/cart/server/cart-actions', () => ({}));
vi.mock('~/features/cart/page/dish-line', () => ({
    DishLine: ({
        line,
        onRemove,
    }: {
        line: CartLine;
        onRemove: () => void;
    }) => (
        <button data-cart-bin={line.id} onClick={onRemove}>
            {line.name}
        </button>
    ),
}));
vi.mock('~/features/cart/page/package-line', () => ({
    PackageLine: () => null,
}));
vi.mock('~/features/cart/page/line-controls', () => ({
    BIN_MARK: 'data-cart-bin',
}));

const WRAP = sampleLine('wrap', { dishId: 'wrap', name: 'Wrap', position: 0 });
const PIZZA = sampleLine('pizza', { name: 'Pizza', position: 1 });
const BOTH = { ...EXAMPLE_CART, lines: [WRAP, PIZZA] };
const ONLY_PIZZA = { ...EXAMPLE_CART, lines: [PIZZA] };

function tell(event: CartEvent): void {
    const [listener] = store.listen.mock.lastCall ?? [];
    act(() => {
        listener(event);
    });
}

beforeEach(() => {
    store.listen.mockReturnValue(() => undefined);
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => {
        run();
        return 0;
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('LineList', () => {
    it('removes a line only once', () => {
        store.change.mockReturnValue(new Promise(() => undefined));
        render(<LineList cart={BOTH} />);
        const bin = screen.getByRole('button', { name: 'Wrap' });
        fireEvent.click(bin);
        fireEvent.click(bin, { clientX: 500, detail: 1 });
        expect(store.change).toHaveBeenCalledExactlyOnceWith(
            { kind: 'remove_line', lineId: 'wrap' },
            ['wrap', 'wrap'],
        );
    });

    it('moves the focus to the next line, or to the title', () => {
        render(
            <>
                <h1 id="cart-title" tabIndex={-1}>
                    Winkelmandje
                </h1>
                <LineList cart={ONLY_PIZZA} />
            </>,
        );
        tell({
            after: ONLY_PIZZA,
            before: BOTH,
            problem: null,
            wish: { kind: 'remove_line', lineId: 'wrap' },
        });
        expect(document.activeElement?.textContent).toBe('Pizza');
        tell({
            after: EXAMPLE_CART,
            before: ONLY_PIZZA,
            problem: null,
            wish: { kind: 'remove_line', lineId: 'pizza' },
        });
        expect(document.activeElement?.id).toBe('cart-title');
    });

    it('moves the focus to a line that came back', () => {
        render(<LineList cart={BOTH} />);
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

    it('leaves the focus alone after a refusal', () => {
        render(<LineList cart={BOTH} />);
        tell({
            after: BOTH,
            before: BOTH,
            problem: { code: 'busy', values: {} },
            wish: { kind: 'remove_line', lineId: 'wrap' },
        });
        expect(document.activeElement).toBe(document.body);
    });
});
