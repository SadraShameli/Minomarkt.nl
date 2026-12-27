import { DishLabel } from '@minomarkt/shared/values/catalogue';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { type ComponentProps, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    CatalogueWishProvider,
    useCatalogueWish,
} from '~/features/menu/catalogue/catalogue-wish';
import { ChosenFilters } from '~/features/menu/catalogue/chosen-filters';
import {
    catalogueFilters,
    listedDishes,
} from '~/features/menu/catalogue/filter-dishes';
import {
    FilterButton,
    pressOption,
} from '~/features/menu/catalogue/filter-parts';
import { FilterSheet } from '~/features/menu/catalogue/filter-sheet';
import {
    CatalogueParameter,
    EVERYTHING,
    type Selection,
} from '~/features/menu/catalogue/selection';

import { BOOK, MENU } from './examples';

const { list, move } = vi.hoisted(() => {
    const moved = vi.fn();
    return {
        list: {
            asked: null as string | null,
            isWaiting: false,
            move: moved,
        },
        move: moved,
    };
});

vi.mock('next/link', () => ({
    default: ({
        onNavigate,
        prefetch: _prefetch,
        scroll: _scroll,
        ...props
    }: ComponentProps<'a'> & {
        readonly onNavigate?: (event: { preventDefault: () => void }) => void;
        readonly prefetch?: boolean;
        readonly scroll?: boolean;
    }) => (
        <a
            {...props}
            onClick={(event) => {
                event.preventDefault();
                onNavigate?.(event);
            }}
        />
    ),
}));
vi.mock('~/components/page/list', () => ({
    ListStep: { New: 'new', Same: 'same' },
    useList: () => list,
    WAITING_FADE: '',
}));
vi.mock('~/components/page/waiting', () => ({
    GlidingNumber: ({ children }: { readonly children: string }) => children,
}));
vi.mock('~/features/measuring', () => ({ measureTypedWord: vi.fn() }));

function OpenFilters() {
    const { setFilterOpen } = useCatalogueWish();
    useEffect(() => setFilterOpen(true), []);
    return null;
}

function show(change: Partial<Selection>, isOpen = false): void {
    const selection = { ...EVERYTHING, ...change };
    render(
        <CatalogueWishProvider book={BOOK} groups={[]} selection={selection}>
            {isOpen && <OpenFilters />}
            <FilterButton />
            <ChosenFilters hasDishes />
            <FilterSheet
                count="Toon 3 gerechten"
                filters={catalogueFilters(listedDishes(MENU), selection, MENU)}
            />
        </CatalogueWishProvider>,
    );
}

function lastMove(): [string, string] {
    const [address, step] = move.mock.lastCall ?? [];
    return [decodeURIComponent(String(address)), String(step)];
}

beforeEach(() => {
    list.asked = null;
    vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('pressing an option', () => {
    it('adds and removes, per filter', () => {
        const { Categories, Labels } = CatalogueParameter;
        const spicy = pressOption(EVERYTHING, Labels, 'pittig');
        expect(spicy.labels).toEqual([DishLabel.Spicy]);
        expect(pressOption(spicy, Labels, 'pittig')).toEqual(EVERYTHING);
        expect(
            pressOption(
                { ...EVERYTHING, categories: ['pizza'] },
                Categories,
                'drinken',
            ).categories,
        ).toEqual(['pizza', 'drinken']);
    });
});

describe('the filter window', () => {
    it('makes one step back for all changes together', async () => {
        show({ word: 'kip' }, true);
        const sheet = within(await screen.findByRole('dialog'));
        fireEvent.click(sheet.getByRole('checkbox', { name: 'Pittig' }));
        expect(lastMove()).toEqual([
            '/producten/?_product_search=kip&_product_labels=pittig',
            'new',
        ]);
        fireEvent.click(sheet.getByRole('checkbox', { name: 'kip' }));
        expect(lastMove()[1]).toBe('same');
    });

    it('clears every filter', async () => {
        show({ ingredients: ['kip'], labels: [DishLabel.Spicy] }, true);
        const sheet = within(await screen.findByRole('dialog'));
        fireEvent.click(sheet.getByRole('button', { name: 'Wis filters' }));
        expect(lastMove()).toEqual(['/producten/', 'new']);
    });

    it('builds on the wish that is still under way', async () => {
        list.asked = '/product-category/pizza/?_product_labels=pittig';
        show({}, true);
        const sheet = within(await screen.findByRole('dialog'));
        expect(
            sheet
                .getByRole('checkbox', { name: 'Pittig' })
                .getAttribute('aria-checked'),
        ).toBe('true');
        fireEvent.click(sheet.getByRole('checkbox', { name: 'kaas' }));
        expect(lastMove()[0]).toBe(
            '/product-category/pizza/?_product_ingredients=kaas&_product_labels=pittig',
        );
    });
});

describe('the chosen filters', () => {
    it('can each be removed and count on the button', () => {
        show({ ingredients: ['kip'], labels: [DishLabel.Spicy] });
        expect(
            screen.getByRole('button', { name: /Filters/ }).textContent,
        ).toContain('2');
        fireEvent.click(
            screen.getByRole('link', { name: 'Verwijder filter kip' }),
        );
        expect(lastMove()).toEqual([
            '/producten/?_product_labels=pittig',
            'new',
        ]);
    });

    it('stay away when nothing is chosen', () => {
        show({});
        expect(screen.queryByRole('list')).toBeNull();
    });
});
