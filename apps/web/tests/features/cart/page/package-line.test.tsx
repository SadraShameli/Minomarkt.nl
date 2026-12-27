import { amountText } from '@minomarkt/shared/amounts';
import type { CartPackage } from '@minomarkt/shared/shapes/cart';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PackageLine } from '~/features/cart/page/package-line';
import type * as Items from '~/features/measuring/items';
import type * as AmountFields from '~/features/menu/amount-field';
import type * as OrderLines from '~/features/order/order-lines';

import { samplePackage, samplePackageLine } from '../sample-cart';

const { cart, openWindow } = vi.hoisted(() => ({
    cart: {
        busyIds: [],
        store: { wantPackage: vi.fn() },
        wishedPieces: new Map<string, number>(),
    },
    openWindow: vi.fn(),
}));

vi.mock('~/features/cart/cart-provider', () => ({ useCart: () => cart }));
vi.mock('~/features/dish', () => ({
    openWindow,
    WindowKind: { Package: 'package' },
}));
vi.mock('~/features/measuring', async () => ({
    ...(await vi.importActual<typeof Items>(
        '~/features/measuring/items',
    )),
}));
vi.mock('~/features/menu', async () => ({
    AmountField: (
        await vi.importActual<typeof AmountFields>(
            '~/features/menu/amount-field',
        )
    ).AmountField,
    DishPhoto: () => null,
    SaveDish: () => null,
}));
vi.mock('~/features/order', async () => ({
    ...(await vi.importActual<typeof OrderLines>(
        '~/features/order/order-lines',
    )),
}));

const onRemove = vi.fn();

function show(changes: Partial<CartPackage> = {}): HTMLElement {
    return render(
        <PackageLine
            onRemove={onRemove}
            ordered={samplePackage('copy', ['one', 'two'], changes)}
        />,
    ).container;
}

afterEach(() => {
    vi.clearAllMocks();
    cart.wishedPieces.clear();
});

describe('PackageLine', () => {
    it('shows the price per package, the saving and the total', () => {
        const { textContent } = show({
            pieces: 2,
            savingCents: 600,
            totalCents: 5400,
        });
        expect(textContent).toContain(`${amountText(2700)} per stuk`);
        expect(textContent).toContain(`Je bespaart ${amountText(600)}`);
        expect(textContent).toContain(amountText(5400));
    });

    it('keeps the price per package while the amount changes', () => {
        cart.wishedPieces.set('copy', 3);
        const { textContent } = show();
        expect(screen.getByRole<HTMLInputElement>('spinbutton').value).toBe(
            '3',
        );
        expect(textContent).toContain(`${amountText(2700)} per stuk`);
    });

    it('changes all dishes together, never a single one', () => {
        show();
        expect(
            screen
                .getAllByRole('button')
                .map((button) => button.getAttribute('aria-label')),
        ).toEqual(['Verlagen', 'Verhogen', 'Verwijder pakket Samen']);
        fireEvent.click(screen.getByRole('button', { name: 'Verhogen' }));
        expect(cart.store.wantPackage).toHaveBeenCalledWith('copy', 2);
        fireEvent.click(
            screen.getByRole('button', { name: 'Verwijder pakket Samen' }),
        );
        expect(onRemove).toHaveBeenCalledOnce();
    });

    it('opens the window when a dish has a required choice', () => {
        show({ hasChoices: true });
        fireEvent.click(
            screen.getByRole('button', { name: 'Wijzigen: Samen' }),
        );
        expect(openWindow.mock.lastCall?.[0]).toMatchObject({
            address: 'samen',
            change: { key: 'copy' },
            kind: 'package',
        });
    });

    it('has nothing to change when every choice is optional', () => {
        show({ lines: [samplePackageLine('one', { hasChoices: true })] });
        expect(
            screen.queryByRole('button', { name: 'Wijzigen: Samen' }),
        ).toBeNull();
    });

    it('explains a package that is gone', () => {
        const { textContent } = show({
            hasChoices: true,
            problems: [{ code: 'package_gone', values: {} }],
        });
        expect(textContent).toContain('Dit pakket is niet meer beschikbaar.');
        expect(
            screen.queryByRole('button', { name: 'Wijzigen: Samen' }),
        ).toBeNull();
    });
});
