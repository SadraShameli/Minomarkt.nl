import { ListGroup } from '@minomarkt/shared/values/search';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    SearchSuggestions,
    type SearchSuggestionsProps,
} from '~/features/search/search-suggestions';

type Asked = [{ params: { query: string } }];

const { followSearchClicks, measureSearch, noteClicked, noteShown, search } =
    vi.hoisted(() => ({
        followSearchClicks: vi.fn(),
        measureSearch: vi.fn(),
        noteClicked: vi.fn(),
        noteShown: vi.fn(),
        search: vi.fn<(asked: Asked) => unknown>(),
    }));

vi.mock('~/features/search/search-client', () => ({
    HITS_IN_FIELD: 8,
    makeSearchClient: () => ({ search }),
    MARK_END: '__/ais-highlight__',
    MARK_START: '__ais-highlight__',
}));
vi.mock('~/features/search/search-clicks', () => ({ followSearchClicks }));
vi.mock('~/features/measuring/events', async (load) => ({
    ...(await load<object>()),
    measureSearch,
}));

const HITS = [
    {
        excerpt: 'Met sla',
        group: ListGroup.Dishes,
        objectID: 'dish_1',
        title: 'Wrap kip',
        url: '#wrap-kip',
    },
    {
        excerpt: '',
        group: ListGroup.Pages,
        objectID: 'pages-3',
        title: 'Kip en wij',
        url: '#kip',
    },
];
const EMPTY = 'Geen resultaten gevonden.';

function answerWith(hits: readonly object[]): void {
    search.mockImplementation(async ([{ params }]: Asked) => ({
        results: [
            {
                hits: params.query === '' ? [] : hits,
                hitsPerPage: 8,
                index: 'site_v3',
                nbHits: hits.length,
                nbPages: 1,
                page: 0,
                params: '',
                processingTimeMS: 1,
                query: params.query,
                queryID: 'query_1',
            },
        ],
    }));
}

const usual: SearchSuggestionsProps = {
    emptyText: EMPTY,
    favourites: [],
    label: 'Zoeken op de site',
    list: { appId: 'APP', listName: 'site_v3', searchKey: 'invented' },
    look: 'page',
    prices: { dish_1: { text: '€9,50', wasCents: 1050 } },
};

function show(values: Partial<SearchSuggestionsProps> = {}): HTMLElement {
    render(<SearchSuggestions {...usual} {...values} />);
    return screen.getByRole('combobox');
}

async function type(field: HTMLElement, word: string): Promise<void> {
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: word } });
    await act(() => vi.advanceTimersByTimeAsync(600));
}

function askedWords(): string[] {
    return search.mock.calls
        .map(([[{ params }]]) => params.query)
        .filter((word) => word !== '');
}

beforeEach(() => {
    vi.useFakeTimers();
    answerWith(HITS);
    followSearchClicks.mockReturnValue({
        noteClicked,
        noteShown,
        readVisitorToken: () => null,
        stop: vi.fn(),
    });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.resetAllMocks();
});

describe('the field with suggestions', () => {
    it('goes on behind the letters that were typed before it came', () => {
        const field = show({ hasFocus: true, startWord: 'piz' });
        assert(field instanceof HTMLInputElement);
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([3, 3]);
    });

    it('shows groups with price and marked letters', async () => {
        await type(show(), 'kip');
        expect(screen.getByRole('group', { name: 'Gerechten' })).toBeDefined();
        const [dish, page] = screen.getAllByRole('option');
        expect(dish?.textContent).toContain('€9,50');
        expect(dish?.getAttribute('href')).toBe('#wrap-kip');
        expect(page?.textContent).toBe('Kip en wij');
        expect(screen.getByRole('status').textContent).toBe('2 resultaten');
        expect(
            screen
                .getByRole('link', { name: 'Alle resultaten bekijken' })
                .getAttribute('href'),
        ).toBe('/zoeken/?zoek=kip');
    });

    it('asks once after a pause in typing', async () => {
        const field = show();
        fireEvent.focus(field);
        for (const word of ['k', 'ki', 'kip']) {
            fireEvent.input(field, {
                inputType: 'insertText',
                target: { value: word },
            });
        }
        await act(() => vi.advanceTimersByTimeAsync(600));
        expect(askedWords()).toEqual(['kip']);
    });

    it('counts a typed word once, after a longer pause', async () => {
        const field = show();
        for (const word of ['p', 'pi', 'piz', 'pizz', 'Pizza ']) {
            fireEvent.change(field, { target: { value: word } });
            await act(() => vi.advanceTimersByTimeAsync(300));
        }
        expect(measureSearch).not.toHaveBeenCalled();
        await act(() => vi.advanceTimersByTimeAsync(5000));
        expect(measureSearch.mock.calls).toEqual([['pizza']]);
    });

    it('says that nothing was found', async () => {
        answerWith([]);
        await type(show(), 'xyz');
        expect(screen.getByRole('status').textContent).toBe(EMPTY);
        expect(screen.queryByRole('option')).toBeNull();
    });

    it('says that searching fails', async () => {
        search.mockRejectedValue(new Error('Away'));
        await type(show(), 'kip');
        expect(screen.getByRole('status').textContent).toContain(
            'Zoeken lukt nu even niet',
        );
    });

    it('is emptied with one button, and keeps the focus', async () => {
        const field = show();
        await type(field, 'kip');
        fireEvent.click(
            screen.getByRole('button', {
                hidden: true,
                name: 'Zoekterm wissen',
            }),
        );
        expect(field).toHaveProperty('value', '');
        expect(document.activeElement).toBe(field);
    });

    it('keeps the word when Escape closes the list', async () => {
        const field = show();
        await type(field, 'kip');
        fireEvent.keyDown(field, { key: 'Escape' });
        await act(() => vi.advanceTimersByTimeAsync(600));
        expect(screen.queryByRole('option')).toBeNull();
        expect(field).toHaveProperty('value', 'kip');
    });

    it('tells which result was shown and chosen', async () => {
        await type(show(), 'kip');
        expect(noteShown).toHaveBeenCalledWith({
            ids: ['dish_1', 'pages-3'],
            listName: 'site_v3',
        });
        const [dish] = screen.getAllByRole('option');
        assert(dish);
        fireEvent.click(dish);
        expect(noteClicked).toHaveBeenCalledWith({
            id: 'dish_1',
            isDish: true,
            listName: 'site_v3',
            place: 1,
            queryNumber: 'query_1',
        });
    });
});

it('shows the favourites in the panel before a word is typed', () => {
    show({
        favourites: [
            {
                address: '#pizza',
                excerpt: '',
                group: ListGroup.Dishes,
                id: 'dish_9',
                name: 'Pizza',
                nameParts: [{ isMarked: false, text: 'Pizza' }],
                photo: null,
                place: 1,
            },
        ],
        look: 'panel',
    });
    expect(screen.getByRole('option').textContent).toBe('Pizza');
    expect(askedWords()).toEqual([]);
});

it('is a plain field with a name before the scripts run', () => {
    const page = renderToString(<SearchSuggestions {...usual} />);
    expect(page).toContain('name="zoek"');
    expect(page).toContain('type="search"');
});
