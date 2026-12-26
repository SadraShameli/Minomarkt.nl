import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
    moveTo,
    OrderList,
} from '../../../../src/admin/components/catalogue/order-list.tsx';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values?: { name?: string; place?: number }) =>
            [key, values?.name, values?.place].filter(Boolean).join(' '),
    }),
}));

function Dishes({ mayRemove = false }: { readonly mayRemove?: boolean }) {
    const [items, setItems] = useState(['Soep', 'Pizza', 'Taart']);
    return (
        <OrderList
            items={items}
            keyOf={(name) => name}
            label="Volgorde"
            mayRemove={mayRemove}
            nameOf={(name) => name}
            onChange={setItems}
        />
    );
}

function shownOrder(): (string | undefined)[] {
    return screen
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent ?? undefined);
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

describe('moveTo', () => {
    it.each([
        [0, 2, ['b', 'c', 'a']],
        [2, 0, ['c', 'a', 'b']],
        [1, 9, ['a', 'c', 'b']],
        [1, -4, ['b', 'a', 'c']],
        [1, 1, ['a', 'b', 'c']],
    ])('moves place %i to %i', (from, to, order) => {
        expect(moveTo(['a', 'b', 'c'], from, to)).toEqual(order);
    });
});

describe('a list with an order', () => {
    it('moves with its buttons and says so', () => {
        render(<Dishes />);
        press('order.up Taart');
        expect(shownOrder()).toEqual(['Soep', 'Taart', 'Pizza']);
        expect(screen.getByRole('status').textContent).toBe(
            'order.moved Taart 2',
        );
    });

    it('stops at both ends', () => {
        render(<Dishes />);
        const up = screen.getByRole<HTMLButtonElement>('button', {
            name: 'order.up Soep',
        });
        const down = screen.getByRole<HTMLButtonElement>('button', {
            name: 'order.down Taart',
        });
        expect([up.disabled, down.disabled]).toEqual([true, true]);
    });

    it('moves to a typed place with the Enter key', () => {
        render(<Dishes />);
        const place = screen.getByLabelText('order.place Taart');
        fireEvent.change(place, { target: { value: '1' } });
        fireEvent.keyDown(place, { key: 'Enter' });
        expect(shownOrder()).toEqual(['Taart', 'Soep', 'Pizza']);
    });

    it('keeps the order when the typed place is no number', () => {
        render(<Dishes />);
        const place = screen.getByLabelText('order.place Taart');
        fireEvent.change(place, { target: { value: 'x' } });
        fireEvent.blur(place);
        expect(shownOrder()).toEqual(['Soep', 'Pizza', 'Taart']);
    });

    it('shows more of one item below its row', () => {
        render(
            <OrderList
                below={(name) => name === 'Pizza' && <p>Meer over {name}</p>}
                items={['Soep', 'Pizza']}
                keyOf={(name) => name}
                label="Volgorde"
                nameOf={(name) => name}
                onChange={vi.fn()}
            />,
        );
        expect(shownOrder()).toEqual(['Soep', 'PizzaMeer over Pizza']);
    });

    it('takes one out only when that may', () => {
        const { unmount } = render(<Dishes />);
        expect(
            screen.queryByRole('button', { name: 'order.remove Soep' }),
        ).toBeNull();
        unmount();
        render(<Dishes mayRemove />);
        press('order.remove Soep');
        expect(shownOrder()).toEqual(['Pizza', 'Taart']);
    });
});
