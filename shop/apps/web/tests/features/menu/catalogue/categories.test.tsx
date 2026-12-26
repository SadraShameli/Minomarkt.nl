import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CatalogueBar } from '~/features/menu/catalogue/catalogue-bar';
import { CatalogueWishProvider } from '~/features/menu/catalogue/catalogue-wish';
import {
    CategoryKinds,
    CategoryList,
} from '~/features/menu/catalogue/category-list';
import {
    categoryGroups,
    categoryRows,
} from '~/features/menu/catalogue/category-rows';
import { listedDishes } from '~/features/menu/catalogue/filter-dishes';
import {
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
            problem: null,
            setTyping: vi.fn(),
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
vi.mock('~/components/page/list', async (original) => ({
    ...(await original<object>()),
    useList: () => list,
}));
vi.mock('~/components/frame/page-bar', () => ({
    PageBar: ({ children }: { readonly children: ReactNode }) => (
        <nav aria-label="Balk" data-page-bar="">
            {children}
        </nav>
    ),
}));
vi.mock('~/features/measuring', () => ({ measureTypedWord: vi.fn() }));
vi.mock('~/lib/use-back-closes', () => ({ useBackCloses: () => undefined }));

const DISHES = listedDishes(MENU);
const ROWS = categoryRows(MENU, DISHES).map(
    ({ categories, count, name }) => ({
        categories,
        count,
        name,
        picture: null,
    }),
);
const GROUPS = categoryGroups(
    MENU,
    DISHES,
    [
        {
            address: '/producten/?_product_category=drinken,nagerechten',
            text: 'Drinken en toetjes',
        },
    ],
    BOOK,
);

function show(change: Partial<Selection>, children: ReactNode): void {
    render(
        <CatalogueWishProvider
            book={BOOK}
            groups={GROUPS}
            selection={{ ...EVERYTHING, ...change }}
        >
            {children}
        </CatalogueWishProvider>,
    );
}

function lastAddress(): string {
    return decodeURIComponent(String(move.mock.lastCall?.[0]));
}

function current(): (string | null)[] {
    return screen
        .getAllByRole('link')
        .filter((link) => link.hasAttribute('aria-current'))
        .map(({ textContent }) => textContent);
}

beforeEach(() => {
    list.asked = null;
    vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
});

describe('the list beside the dishes', () => {
    it('marks the category and leads to its own page', () => {
        show({ categories: ['drinken'] }, <CategoryList count="2" rows={ROWS} />);
        expect(current()).toEqual(['Drinken2']);
        fireEvent.click(screen.getByRole('link', { name: /Wraps/ }));
        expect(lastAddress()).toBe('/product-category/wraps-en-broodjes/');
        fireEvent.click(screen.getByRole('link', { name: /Pizza’s/ }));
        expect(lastAddress()).toBe(
            '/producten/?_product_category=pizza,kip-pizza-s',
        );
    });

    it('follows the press at once and keeps a word under way', () => {
        list.asked = '/producten/?_product_search=kip';
        show({}, <CategoryList count="2" rows={ROWS} />);
        fireEvent.click(screen.getByRole('link', { name: /Drinken/ }));
        expect(lastAddress()).toBe(
            '/product-category/drinken/?_product_search=kip',
        );
    });

    it('waits a moment after typing and then searches everywhere', () => {
        vi.useFakeTimers();
        show({ categories: ['drinken'] }, <CategoryList count="2" rows={ROWS} />);
        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'cola' },
        });
        expect(move).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(new URL(lastAddress()).pathname).toBe('/producten/');
        expect(new URL(lastAddress()).search).toBe('?_product_search=cola');
    });
});

describe('the kinds of a group', () => {
    it('show the whole group or one kind as chosen', () => {
        show({ categories: ['pizza', 'kip-pizza-s'] }, <CategoryKinds />);
        expect(current()).toEqual(['Alle pizza’s']);
        expect(screen.getByRole('link', { name: 'Kip' })).toBeDefined();
        cleanup();
        show({ categories: ['nagerechten'] }, <CategoryKinds />);
        expect(current()).toEqual(['Nagerechten']);
    });

    it('stay away without a group', () => {
        show({ categories: ['wraps-en-broodjes'] }, <CategoryKinds />);
        expect(screen.queryByRole('navigation')).toBeNull();
    });
});

describe('the bar on a phone', () => {
    const bar = <CatalogueBar drawing={null} rows={ROWS} />;

    it.each<[Partial<Selection>, string]>([
        [{}, 'Categorieën'],
        [{ categories: ['drinken'] }, 'Drinken'],
        [
            { categories: ['drinken', 'nagerechten'] },
            'Drinken\u00A0en\u00A0toetjes',
        ],
        [{ categories: ['drinken', 'pizza'] }, '2\u00A0categorieën'],
    ])('%o is called "%s"', (change, name) => {
        show(change, bar);
        const [category] = screen.getAllByRole('button');
        expect(category?.textContent?.replaceAll(' ', '\u00A0')).toBe(name);
    });

    it('opens the categories in a drawer', async () => {
        show({}, bar);
        fireEvent.click(screen.getByRole('button', { name: 'Categorieën' }));
        const drawer = within(await screen.findByRole('dialog'));
        fireEvent.click(drawer.getByRole('link', { name: /Drinken/ }));
        expect(lastAddress()).toBe('/product-category/drinken/');
    });

    it('clears the word and closes the search with Escape', () => {
        show({ labels: [], word: 'kip' }, bar);
        fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' });
        expect(screen.queryByRole('searchbox')).toBeNull();
        expect(lastAddress()).toBe('/producten/');
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: 'Zoek een gerecht' }),
        );
    });
});
