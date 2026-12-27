import type { CartLine } from '@minomarkt/shared/shapes/cart';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LineList } from '~/features/cart/page/line-list';

import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { sampleLine } from '../sample-cart';

const { store } = vi.hoisted(() => ({
    store: { change: vi.fn() },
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
        <button onClick={onRemove} type="button">
            {line.name}
        </button>
    ),
}));
vi.mock('~/features/cart/page/package-line', () => ({
    PackageLine: () => null,
}));
vi.mock('~/features/cart/page/line-focus', () => ({
    LINE_LIST_ID: 'cart-lines',
}));

const WRAP = sampleLine('wrap', { dishId: 'wrap', name: 'Wrap', position: 0 });
const PIZZA = sampleLine('pizza', { name: 'Pizza', position: 1 });
const BOTH = { ...EXAMPLE_CART, lines: [WRAP, PIZZA] };

afterEach(() => {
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
});
