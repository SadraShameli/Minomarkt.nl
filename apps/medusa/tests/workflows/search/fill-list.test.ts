import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import { captureError } from '@minomarkt/observability/logger';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    type ListDocument,
    menuDocuments,
} from '~/workflows/search/dish-document';
import {
    fillList,
    fingerprintLists,
    followDishes,
    type ListChange,
    withOneReading,
} from '~/workflows/search/fill-list';
import { SearchList } from '~/workflows/search/search-lists';

import { makeCategory, makeMenu, makePackage } from './examples';

const { openCatalogue, readCatalogue, readPageDocuments } = vi.hoisted(() => ({
    openCatalogue: vi.fn(),
    readCatalogue: vi.fn(),
    readPageDocuments: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({
    captureError: vi.fn(),
}));

vi.mock('~/workflows/menu/read-catalogue', () => ({
    openCatalogue,
    readCatalogue,
}));

vi.mock('~/workflows/search/page-documents', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readPageDocuments,
}));

const SINCE = { since: new Date('2027-01-09T12:00:00.000Z') };
const search = vi.fn();

const scope = {
    resolve: () => ({ search }),
} as unknown as MedusaContainer;

const spicy = {
    id: 'tag',
    name: 'Pittig',
    address: 'pittig',
    titleLanguages: [],
};
const chicken = {
    id: 'kip',
    kind: TermKind.Ingredient,
    name: 'Kip',
    address: 'kip',
    text: '',
    position: 0,
};

function makeShop(values: Partial<Menu> = {}): Menu {
    return makeMenu({
        categories: [makeCategory('wraps', { name: 'Wraps' })],
        dishes: [
            makeDish('dish_a', { categoryIds: ['wraps'], tags: [spicy] }),
            makeDish('dish_b', { terms: [chicken] }),
        ],
        packages: [
            makePackage('pack_c', {
                items: [
                    { id: 'item', dishId: 'dish_a', pieces: 1, position: 0 },
                ],
            }),
        ],
        ...values,
    });
}

function makePage(id: string): ListDocument {
    const [document] = menuDocuments(makeMenu({ dishes: [makeDish(id)] }));
    if (!document) {
        throw new Error('No document');
    }
    return { ...document, id: `page:${id}` };
}

function hold(documents: readonly ListDocument[], count?: number): void {
    search.mockResolvedValue({
        hits: documents.map((document) => ({ id: document.id, document })),
        metadata: { skip: 0, take: 1000, count: count ?? documents.length },
    });
}

async function fill(
    list: SearchList,
    context: Parameters<typeof fillList>[2] = {},
): Promise<ListChange[]> {
    const changes: ListChange[] = [];
    for await (const some of fillList(scope, list, context)) {
        changes.push(...some);
    }
    return changes;
}

function sentIds(changes: readonly ListChange[]): string[] {
    return changes.flatMap((change) =>
        change.action === 'upsert' ? change.documents.map(({ id }) => id) : [],
    );
}

function goneIds(changes: readonly ListChange[]): string[] {
    return changes.flatMap((change) =>
        change.action === 'delete' ? change.filters.id : [],
    );
}

function follow(content: object) {
    return followDishes(scope, {
        data: { dishIds: [], packageIds: [], categoryIds: [], ...content },
    });
}

beforeEach(() => {
    vi.mocked(captureError).mockClear();
    readCatalogue.mockReset().mockResolvedValue(makeShop());
    openCatalogue.mockReset().mockResolvedValue(readCatalogue);
    readPageDocuments.mockReset().mockResolvedValue([makePage('1')]);
    search
        .mockReset()
        .mockRejectedValue(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'No list yet'),
        );
});

describe('following a change', () => {
    it('sends a changed dish and each package with it', async () => {
        const changes = await follow({ dishIds: ['dish_a'] });
        expect(sentIds(changes)).toEqual(['dish_a', 'pack_c']);
        expect(goneIds(changes)).toEqual([]);
    });

    it('sends every dish of a changed category', async () => {
        const changes = await follow({ categoryIds: ['wraps'] });
        expect(sentIds(changes)).toEqual(['dish_a', 'pack_c']);
    });

    it('reads the menu once for all lists that follow one change', async () => {
        const event = {
            data: { categoryIds: [], dishIds: ['dish_a'], packageIds: [] },
        };
        await followDishes(scope, event, Locale.Dutch);
        await followDishes(scope, event, Locale.English);
        expect(openCatalogue).toHaveBeenCalledTimes(1);
        await followDishes(scope, { ...event }, Locale.Dutch);
        expect(openCatalogue).toHaveBeenCalledTimes(2);
    });

    it('takes out a dish that is hidden or gone', async () => {
        readCatalogue.mockResolvedValue(
            makeShop({
                dishes: [makeDish('dish_a', { hiddenFromList: true })],
                packages: [],
            }),
        );
        const changes = await follow({ dishIds: ['dish_a', 'dish_x'] });
        expect(sentIds(changes)).toEqual([]);
        expect(goneIds(changes)).toEqual(['dish_a', 'dish_x']);
    });
});

describe('a full rebuild', () => {
    it('gives everything, sorted by id', async () => {
        await expect(fill(SearchList.Site).then(sentIds)).resolves.toEqual([
            'dish_a',
            'dish_b',
            'pack_c',
            'page:1',
        ]);
    });

    it('gives the list "dishes" no pages', async () => {
        const changes = await fill(SearchList.Dishes);
        expect(sentIds(changes)).toEqual(['dish_a', 'dish_b', 'pack_c']);
        expect(readPageDocuments).not.toHaveBeenCalled();
    });

    it('goes on where an earlier one stopped', async () => {
        const changes = await fill(SearchList.Site, { last_key: 'dish_b' });
        expect(sentIds(changes)).toEqual(['pack_c', 'page:1']);
    });

    it('stops when it finds far less than the list holds', async () => {
        hold([], 20);
        await expect(fill(SearchList.Dishes)).rejects.toMatchObject({
            code: 'too_few_documents',
            found: 3,
            present: 20,
        });
    });

    it.each([
        ['half of a list', 6],
        ['less than half of a small list', 19],
    ])('goes on with %s', async (_name, count) => {
        hold([], count);
        await expect(
            fill(SearchList.Dishes).then(sentIds),
        ).resolves.toHaveLength(3);
    });

    it('stops when the site gives no answer, so no page is lost', async () => {
        hold([makePage('1')]);
        readPageDocuments.mockRejectedValue(new Error('No answer'));
        await expect(fill(SearchList.Site)).rejects.toThrow('No answer');
    });

    it('starts with the dishes when the site is not up yet', async () => {
        readPageDocuments.mockRejectedValue(new Error('No answer'));
        await expect(fill(SearchList.Site).then(sentIds)).resolves.toEqual([
            'dish_a',
            'dish_b',
            'pack_c',
        ]);
        expect(captureError).toHaveBeenCalledTimes(1);
    });

    it('stops when the list in use cannot be asked', async () => {
        search.mockRejectedValue(new Error('Refused'));
        await expect(fill(SearchList.Site)).rejects.toThrow('Refused');
    });
});

describe('a partial rebuild', () => {
    beforeEach(() => {
        hold([...menuDocuments(makeShop()), makePage('1')]);
    });

    it('sends nothing when nothing differs', async () => {
        await expect(
            fill(SearchList.Site, { catchup: SINCE }),
        ).resolves.toEqual([]);
    });

    it.each([
        [
            'category',
            { categories: [makeCategory('wraps', { name: 'Rollen' })] },
            ['dish_a'],
        ],
        [
            'tag',
            {
                dishes: [
                    makeDish('dish_a', {
                        categoryIds: ['wraps'],
                        tags: [{ ...spicy, name: 'Heet' }],
                    }),
                    makeDish('dish_b', { terms: [chicken] }),
                ],
            },
            ['dish_a'],
        ],
        [
            'term',
            {
                dishes: [
                    makeDish('dish_a', {
                        categoryIds: ['wraps'],
                        tags: [spicy],
                    }),
                    makeDish('dish_b', {
                        terms: [{ ...chicken, name: 'Kipfilet' }],
                    }),
                ],
            },
            ['dish_b'],
        ],
    ])('sends the dishes of a renamed %s', async (_name, values, ids) => {
        readCatalogue.mockResolvedValue(makeShop(values));
        const changes = await fill(SearchList.Site, { catchup: SINCE });
        expect(sentIds(changes)).toEqual(ids);
        expect(goneIds(changes)).toEqual([]);
    });

    it('takes out what is no longer there', async () => {
        readCatalogue.mockResolvedValue(makeShop({ packages: [] }));
        readPageDocuments.mockResolvedValue([]);
        const changes = await fill(SearchList.Site, { catchup: SINCE });
        expect(sentIds(changes)).toEqual([]);
        expect(goneIds(changes)).toEqual(['pack_c', 'page:1']);
    });

    it('keeps the pages when the site gives no answer', async () => {
        readCatalogue.mockResolvedValue(makeShop({ packages: [] }));
        readPageDocuments.mockRejectedValue(new Error('No answer'));
        const changes = await fill(SearchList.Site, { catchup: SINCE });
        expect(goneIds(changes)).toEqual(['pack_c']);
        expect(captureError).toHaveBeenCalledTimes(1);
    });

    it('stops when the list cannot be read whole', async () => {
        hold([], 1001);
        await expect(fill(SearchList.Site, { catchup: SINCE })).rejects.toThrow(
            'more than can be compared',
        );
    });
});

describe('one turn for all lists', () => {
    const fillBoth = () =>
        Promise.all([fill(SearchList.Site), fill(SearchList.Dishes)]);

    it('reads the menu once', async () => {
        await withOneReading(scope, fillBoth);
        expect(openCatalogue).toHaveBeenCalledOnce();
    });

    it('fails with the menu, and not before a list asks for it', async () => {
        openCatalogue.mockRejectedValue(new Error('No menu'));
        await expect(withOneReading(scope, fillBoth)).rejects.toThrow(
            'No menu',
        );
        await expect(
            withOneReading(scope, async () => 'no list'),
        ).resolves.toBe('no list');
    });

    it('ends with the turn, so a rebuild sees what changed since', async () => {
        await withOneReading(scope, fillBoth);
        await fillBoth();
        expect(openCatalogue).toHaveBeenCalledTimes(3);
    });
});

it('gives only the named documents when asked for them', async () => {
    const changes = await fill(SearchList.Site, {
        filters: { id: ['dish_b', 'dish_x'] },
    });
    expect(sentIds(changes)).toEqual(['dish_b']);
    expect(goneIds(changes)).toEqual(['dish_x']);
});

describe('the fingerprint of all lists', () => {
    async function fingerprintOfShop(shop: Menu): Promise<string | null> {
        openCatalogue.mockResolvedValue(async () => shop);
        readPageDocuments.mockResolvedValue([makePage('over-ons')]);
        return fingerprintLists(scope);
    }

    it('stays the same in another order, and asks no list', async () => {
        const shop = makeShop();
        const before = await fingerprintOfShop(shop);
        const after = await fingerprintOfShop({
            ...shop,
            dishes: shop.dishes.toReversed(),
        });
        expect(after).toBe(before);
        expect(search).not.toHaveBeenCalled();
    });

    it('is none when the pages of a language cannot be read', async () => {
        openCatalogue.mockResolvedValue(async () => makeShop());
        readPageDocuments.mockRejectedValue(new Error('away'));
        await expect(fingerprintLists(scope)).resolves.toBeNull();
    });

    it('compares with the same pages, read once', async () => {
        openCatalogue.mockResolvedValue(async () => makeShop());
        readPageDocuments.mockReset().mockResolvedValue([makePage('over-ons')]);
        search.mockResolvedValue({ hits: [], metadata: { count: 0 } });
        await withOneReading(scope, async () => {
            await fingerprintLists(scope);
            const asked = readPageDocuments.mock.calls.length;
            for await (const _ of fillList(scope, SearchList.Site, {
                catchup: SINCE,
                filters: undefined,
                last_key: undefined,
            })) {
                expect(readPageDocuments).toHaveBeenCalledTimes(asked);
            }
        });
    });

    it('is another one when a dish has another name', async () => {
        const shop = makeShop();
        const before = await fingerprintOfShop(shop);
        const after = await fingerprintOfShop({
            ...shop,
            dishes: shop.dishes.map((dish) => ({ ...dish, name: 'Nieuw' })),
        });
        expect(after).not.toBe(before);
    });
});
