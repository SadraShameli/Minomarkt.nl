import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { render } from '@testing-library/react';
import type * as Motion from 'motion/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CartExtras, CartFavourites } from '~/features/cart/page/cart-extras';

const { isSeen } = vi.hoisted(() => ({ isSeen: vi.fn() }));

vi.mock('motion/react', async (original) => ({
    ...(await original<typeof Motion>()),
    useInView: isSeen,
}));
vi.mock('~/features/menu', () => ({
    DishRow: ({
        dishes,
        title,
    }: {
        dishes: readonly DishCard[];
        title: string;
    }) => `${title}: ${dishes.map(({ name }) => name).join(', ')}`,
    MenuNowPlace: ({ children }: { readonly children: ReactNode }) => children,
}));

const LINK = { title: 'Bekijk alle gerechten', url: '/producten/' };

function dishes(...names: string[]): DishCard[] {
    return names.map((name) => ({ id: name, name }) as DishCard);
}

function extras(...names: string[]) {
    return (
        <CartExtras depositMode="off" dishes={dishes(...names)} link={LINK} />
    );
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('the extras', () => {
    it('keep their place while the customer looks at them', () => {
        isSeen.mockReturnValue(true);
        const { container, rerender } = render(extras('Cola', 'Ayran'));
        rerender(extras('Ayran'));
        expect(container.textContent).toBe('Lekker erbij: Cola, Ayran');
    });

    it('follow the cart when nobody sees them', () => {
        isSeen.mockReturnValue(false);
        const { container, rerender } = render(extras('Cola', 'Ayran'));
        rerender(extras('Ayran'));
        expect(container.textContent).toBe('Lekker erbij: Ayran');
    });

    it('leave no empty panel', () => {
        const { container } = render(extras());
        expect(container.childElementCount).toBe(0);
    });
});

it('shows the favourites under their own title', () => {
    const { container } = render(
        <CartFavourites
            depositMode="off"
            dishes={dishes('Kapsalon')}
            link={LINK}
        />,
    );
    expect(container.textContent).toBe('Favorieten: Kapsalon');
});
