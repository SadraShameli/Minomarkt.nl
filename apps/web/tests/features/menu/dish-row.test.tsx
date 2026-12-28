import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { ListName } from '@minomarkt/shared/values/measuring';
import { DepositMode } from '@minomarkt/shared/values/order';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { DishRow } from '~/features/menu/dish-row';

vi.mock('~/components/page/moving-row', () => ({
    MovingRow: ({
        children,
        label,
    }: {
        readonly children: ReactNode;
        readonly label: string;
    }) => <section aria-label={label}>{children}</section>,
}));
vi.mock('~/features/menu/dish-card', () => ({
    DishCard: ({ dish }: { readonly dish: DishCard }) => (
        <article>{dish.name}</article>
    ),
}));

function dishes(count: number): DishCard[] {
    return Array.from(
        { length: count },
        (_, place) =>
            ({ id: `dish-${place}`, name: `Gerecht ${place}` }) as DishCard,
    );
}

function show(count: number): void {
    render(
        <DishRow
            depositMode={DepositMode.Off}
            dishes={dishes(count)}
            listName={ListName.ProductSelection}
            title="Vaak gekozen"
        />,
        { wrapper: WithQuery },
    );
}

describe('DishRow', () => {
    it.each([1, 12])('shows all %s dishes', (count) => {
        show(count);
        expect(screen.getAllByRole('article')).toHaveLength(count);
    });

    it('leaves no title behind without dishes', () => {
        show(0);
        expect(screen.queryByRole('region')).toBeNull();
    });
});
