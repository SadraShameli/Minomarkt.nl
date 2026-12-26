import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import {
    withNuqsTestingAdapter,
    type UrlUpdateEvent,
} from 'nuqs/adapters/testing';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cardCategories } from '~/features/menu/card/card-data';
import { MenuCard } from '~/features/menu/card/menu-card';

import { MENU } from '../catalogue/examples';

const { openWindow, searchCard, visitor } = vi.hoisted(() => ({
    openWindow: vi.fn(),
    searchCard: vi.fn(),
    visitor: { mayOrder: true },
}));

vi.mock('next/link', () => ({
    default: ({
        onNavigate,
        prefetch: _prefetch,
        ...props
    }: ComponentProps<'a'> & {
        readonly onNavigate?: (event: { preventDefault: () => void }) => void;
        readonly prefetch?: boolean;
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
vi.mock('~/features/dish', () => ({
    OPENER_MARK: 'data-order-opener',
    openWindow,
    prepareWindow: vi.fn(),
    WindowKind: { Dish: 'dish' },
}));
vi.mock('~/features/measuring', () => ({ measureTypedWord: vi.fn() }));
vi.mock('~/features/menu/measure-lists', () => ({
    MeasureResults: () => null,
}));
vi.mock('~/features/menu/card/search-card-action', () => ({ searchCard }));
vi.mock('~/features/menu/visitor', () => ({ useVisitor: () => visitor }));
vi.mock('~/lib/use-back-closes', () => ({ useBackCloses: () => undefined }));

const [first, ...others] = cardCategories(
    {
        ...MENU,
        categories: MENU.categories.map((category) =>
            category.id === 'pizza'
                ? { ...category, text: 'Uit de oven. Elke dag vers.' }
                : category,
        ),
    },
    { categories: null, showsAllergens: true, showsIngredients: true },
);
const CATEGORIES = first
    ? [
          {
              ...first,
              dishes: first.dishes.map((dish) => ({
                  ...dish,
                  sizes: [
                      { choiceId: 'small', label: 'Klein', priceCents: 1000 },
                      { choiceId: 'large', label: 'Groot', priceCents: 1300 },
                  ],
              })),
          },
          ...others,
      ]
    : [];

const scrollIntoView = vi.fn();
const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();

function show(searchParams = ''): void {
    render(<MenuCard anchor="menukaart" categories={CATEGORIES} />, {
        wrapper: withNuqsTestingAdapter({
            hasMemory: true,
            onUrlUpdate,
            searchParams,
        }),
    });
}

function typeWord(word: string): void {
    fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: word },
    });
}

beforeEach(() => {
    visitor.mayOrder = true;
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            public disconnect(): void {}
            public observe(): void {}
        },
    );
    Element.prototype.scrollIntoView = scrollIntoView;
    vi.stubGlobal('scrollTo', vi.fn());
    Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: { ready: Promise.resolve() },
    });
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
});

describe('a dish on the card', () => {
    it('opens the window with the size that was pressed', () => {
        show();
        const large = screen.getByRole('button', {
            name: /Bestel margherita, Groot/,
        });
        fireEvent.click(large);
        expect(openWindow).toHaveBeenCalledExactlyOnceWith({
            address: 'margherita',
            kind: 'dish',
            opener: large,
            startChoiceId: 'large',
        });
    });

    it('opens the window by its name, and has its own page', () => {
        show();
        const name = screen.getByRole('link', { name: 'lahmacun' });
        expect(name.getAttribute('href')).toBe('/product/lahmacun/');
        fireEvent.click(name);
        expect(openWindow).toHaveBeenCalledOnce();
    });

    it('shows only its prices while ordering is off', () => {
        visitor.mayOrder = false;
        show();
        expect(screen.queryByRole('button', { name: /Bestel/ })).toBeNull();
        fireEvent.click(screen.getByRole('link', { name: 'lahmacun' }));
        expect(openWindow).not.toHaveBeenCalled();
    });
});

it('unfolds the text about a category', () => {
    show();
    const more = screen.getByRole('button', { name: "Lees meer over Pizza's" });
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    expect(more.textContent).toContain('Lees minder');
});

describe('the way through the card', () => {
    it('lands on a category and puts it in the address', () => {
        show();
        const [guide] = screen.getAllByRole('navigation', {
            name: 'Menusecties',
        });
        if (guide === undefined) {
            throw new Error('The card has no guide.');
        }
        const link = within(guide).getByRole('link', { name: 'Drinken' });
        fireEvent.click(link);
        expect(scrollIntoView).toHaveBeenCalled();
        expect(window.location.hash).toBe('#menu-drinken');
        expect(link.hasAttribute('aria-current')).toBe(true);
    });

    it.each(['#menu-drinken', '#drinken'])('opens at %s', async (hash) => {
        window.history.replaceState(null, '', `/menu/${hash}`);
        show();
        await waitFor(() => {
            expect(scrollIntoView).toHaveBeenCalledWith({
                behavior: 'instant',
                block: 'start',
            });
        });
    });

    it('shows the whole card with its numbers', async () => {
        show();
        fireEvent.click(screen.getByRole('button', { name: 'Hele kaart' }));
        const index = within(await screen.findByRole('dialog'));
        expect(
            index.getByRole('link', { name: /Drinken 2 dranken/ }),
        ).toBeDefined();
    });
});

describe('searching on the card', () => {
    it('keeps what fits, remembers it and can be cleared', async () => {
        searchCard.mockResolvedValue(['cola']);
        show();
        typeWord('cola');
        await screen.findByText('1 gerecht');
        expect(screen.queryByRole('link', { name: 'lahmacun' })).toBeNull();
        expect(onUrlUpdate.mock.lastCall?.[0]).toMatchObject({
            options: { history: 'push' },
            queryString: '?_menu_search=cola',
        });
        fireEvent.click(screen.getByRole('button', { name: 'Wis zoekwoord' }));
        await screen.findByRole('link', { name: 'lahmacun' });
        expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe('');
    });

    it('shows the same for a shared address', async () => {
        searchCard.mockResolvedValue(['cola', 'wrap-kip']);
        show('?_menu_search=kip&_menu_labels=spicy');
        await screen.findByText('1 gerecht');
        expect(screen.getByRole('link', { name: 'wrap-kip' })).toBeDefined();
        expect(screen.getByDisplayValue('kip')).toBeDefined();
    });

    it('keeps the whole card when the search fails', async () => {
        searchCard.mockResolvedValue(null);
        show();
        typeWord('cola');
        await screen.findByText(
            'Zoeken lukt nu even niet. Probeer het zo opnieuw.',
        );
        expect(screen.getByRole('link', { name: 'lahmacun' })).toBeDefined();
        expect(screen.getByDisplayValue('cola')).toBeDefined();
    });

    it('says when nothing fits', async () => {
        searchCard.mockResolvedValue([]);
        show();
        typeWord('sushi');
        await screen.findByText('Geen gerechten gevonden');
        expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('clears the filter for a category that is hidden', async () => {
        show('?_menu_labels=spicy');
        expect(document.getElementById('menu-drinken')).toBeNull();
        window.history.replaceState(null, '', '/menu/#menu-drinken');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        await waitFor(() => {
            expect(document.getElementById('menu-drinken')).not.toBeNull();
        });
    });
});
