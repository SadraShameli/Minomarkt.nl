import { WithQuery } from '@minomarkt/web/tests/with-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SearchHere } from '~/features/search/page/search-here';
import type { SearchResults } from '~/features/search/search-results';

const { askSearchResults } = vi.hoisted(() => ({ askSearchResults: vi.fn() }));

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('~/features/search/search-results', () => ({ askSearchResults }));
vi.mock('~/features/search/page/search-opening', () => ({
    SearchOpening: ({ drawing, status }: Record<string, string>) => (
        <h1 data-drawing={drawing}>{status}</h1>
    ),
}));
vi.mock('~/features/menu', () => ({
    DishCard: () => null,
    MeasureResults: () => null,
    MenuNowPlace: ({ children }: { readonly children: ReactNode }) => children,
    PackageCardRow: () => null,
    RowTitle: ({ children }: { readonly children: ReactNode }) => (
        <h2>{children}</h2>
    ),
}));

const NOTHING: SearchResults = {
    articles: [],
    dishes: [],
    drawing: 'empty-plate',
    packages: [],
    pages: [],
};
const ONE_PAGE: SearchResults = {
    ...NOTHING,
    drawing: 'bag',
    pages: [
        { address: '/contact/', excerpt: 'Bel ons', id: '1', title: 'Contact' },
    ],
};

const START = <p>Kies een gerecht</p>;

function show(search: string, start: ReactNode = START): void {
    window.history.replaceState(null, '', `/zoeken/?${search}`);
    render(
        <WithQuery>
            <SearchHere
                depositMode="off"
                drawings={{}}
                list={null}
                prices={{}}
                search={search}
                titleWords="Zoeken naar #"
            >
                {start}
            </SearchHere>
        </WithQuery>,
    );
}

function title(): HTMLElement {
    return screen.getByRole('heading', { level: 1 });
}

afterEach(() => {
    cleanup();
    askSearchResults.mockReset();
    router.replace.mockReset();
    window.history.replaceState(null, '', '/');
});

describe('the search page', () => {
    it('asks nothing without a word and shows a way to start', () => {
        show('');
        expect(title().textContent).toBe('Waar ben je naar op zoek?');
        expect(screen.getByText('Kies een gerecht')).toBeDefined();
        expect(askSearchResults).not.toHaveBeenCalled();
    });

    it('shows what one question for the word found', async () => {
        askSearchResults.mockResolvedValue(ONE_PAGE);
        show('zoek=contact');
        expect(
            await screen.findByRole('link', { name: /Contact/ }),
        ).toBeDefined();
        expect(askSearchResults).toHaveBeenCalledTimes(1);
        expect(askSearchResults.mock.lastCall?.[0]).toBe('contact');
        expect(screen.queryByText('Kies een gerecht')).toBeNull();
    });

    it('says that nothing was found, with a way on', async () => {
        askSearchResults.mockResolvedValue(NOTHING);
        show('zoek=xyz');
        expect(
            await screen.findByText('Geen resultaten voor “xyz”'),
        ).toBeDefined();
        expect(title().dataset.drawing).toBe('empty-plate');
        expect(screen.getByText('Kies een gerecht')).toBeDefined();
    });

    it('asks the page itself for a way on that it does not have', async () => {
        askSearchResults.mockResolvedValue(NOTHING);
        show('zoek=xyz', null);
        await waitFor(() =>
            expect(router.replace).toHaveBeenCalledWith('/zoeken/?zoek=xyz', {
                scroll: false,
            }),
        );
    });
});
