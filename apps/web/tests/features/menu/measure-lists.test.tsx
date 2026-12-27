import { FilterName } from '@minomarkt/shared/shapes/measuring';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type * as Measuring from '~/features/measuring';
import type * as Items from '~/features/measuring/items';
import {
    type MeasuredFilters,
    MeasureResults,
    MeasureViewedDish,
} from '~/features/menu/measure-lists';

const { measureFilterMenu, measureViewItem, startListsAgain } = vi.hoisted(
    () => ({
        measureFilterMenu: vi.fn<typeof Measuring.measureFilterMenu>(),
        measureViewItem: vi.fn(),
        startListsAgain: vi.fn(),
    }),
);

vi.mock('~/features/measuring', async () => ({
    ...(await vi.importActual<typeof Items>(
        '~/features/measuring/items',
    )),
    measureFilterMenu,
    measureViewItem,
    startListsAgain,
}));

function follow(first: MeasuredFilters, second: MeasuredFilters): unknown[] {
    const { rerender } = render(
        <MeasureResults filters={first} results="first" />,
    );
    measureFilterMenu.mockClear();
    rerender(<MeasureResults filters={second} results="first" />);
    return measureFilterMenu.mock.calls.filter(
        ([, chosen]) => chosen.length > 0,
    );
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('a dish that is looked at', () => {
    it('is counted once with the price of its offer', () => {
        const dish = sampleDish('pizza', {
            offer: { endsAt: null, priceCents: 800, wasCents: 1000 },
        });
        const { rerender } = render(<MeasureViewedDish dish={dish} />);
        rerender(<MeasureViewedDish dish={{ ...dish }} />);
        expect(measureViewItem).toHaveBeenCalledExactlyOnceWith({
            googleId: 'pizza',
            name: 'pizza',
            priceCents: 800,
            quantity: 1,
        });
    });

    it('is not counted without a price', () => {
        render(
            <MeasureViewedDish dish={sampleDish('a', { priceCents: null })} />,
        );
        expect(measureViewItem).not.toHaveBeenCalled();
    });
});

describe('the filters of a list', () => {
    it('counts nothing that was already chosen when the page opened', () => {
        render(
            <MeasureResults
                filters={{ [FilterName.ProductCategory]: ['pizza'] }}
                results="first"
            />,
        );
        expect(
            measureFilterMenu.mock.calls.every(
                ([, chosen]) => chosen.length === 0,
            ),
        ).toBe(true);
        expect(startListsAgain).not.toHaveBeenCalled();
    });

    it('names all values of a filter that got another value', () => {
        expect(
            follow(
                {
                    [FilterName.ProductCategory]: ['pizza'],
                    [FilterName.ProductLabels]: ['pittig'],
                },
                {
                    [FilterName.ProductCategory]: ['pizza', 'wraps'],
                    [FilterName.ProductLabels]: ['pittig'],
                },
            ),
        ).toEqual([[FilterName.ProductCategory, ['pizza', 'wraps']]]);
    });

    it('counts no filter that was emptied', () => {
        expect(follow({ [FilterName.BundleSearch]: ['thuis'] }, {})).toEqual(
            [],
        );
    });

    it('names only the label that was switched on at the menu card', () => {
        expect(
            follow(
                { [FilterName.MenuLabel]: ['spicy'] },
                { [FilterName.MenuLabel]: ['spicy', 'vegetarian'] },
            ),
        ).toEqual([[FilterName.MenuLabel, ['vegetarian']]]);
    });

    it('counts the cards again when other results stand there', () => {
        const { rerender } = render(
            <MeasureResults filters={{}} results="first" />,
        );
        rerender(<MeasureResults filters={{}} results="second" />);
        expect(startListsAgain).toHaveBeenCalledOnce();
    });
});
