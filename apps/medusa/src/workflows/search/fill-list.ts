import { AsyncLocalStorage } from 'node:async_hooks';

import type {
    Event,
    MedusaContainer,
    SearchDocument,
    SearchSeedContext,
} from '@medusajs/framework/types';
import { MedusaError, Modules, search } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import { SHOP_EVENT_CONTENT, ShopEvent } from '@minomarkt/shared/events';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { readAhead } from '~/lib/do-each';
import { fingerprintOf } from '~/lib/outside-copy';
import {
    type CatalogueReader,
    openCatalogue,
} from '~/workflows/menu/read-catalogue';

import { type ListDocument, menuDocuments } from './dish-document';
import { PAGE_PREFIX, readPageDocuments } from './page-documents';
import { SearchList, SITE_LISTS } from './search-lists';

const TOO_FEW_DOCUMENTS = 'too_few_documents';

export const TooFewDocuments = z.object({
    code: z.literal(TOO_FEW_DOCUMENTS),
    found: z.int().nonnegative(),
    present: z.int().nonnegative(),
});

const SMALLEST_COMPARED_LIST = 20;
const LARGEST_LIST = 1000;

const COMPARED_FIELDS = [
    'title',
    'group',
    'groupTitle',
    'excerpt',
    'content',
    'categories',
    'url',
    'image',
] as const satisfies readonly (keyof ListDocument)[];

export const LIST_FIELDS = search.define({
    id: search.keyword().filterable(),
    group: search.keyword().filterable(),
    groupTitle: search.keyword(),
    title: search.text().searchable({ weight: 3 }),
    dishName: search.text().searchable({ weight: 3 }),
    titleWords: search.text().searchable({ weight: 2 }).array(),
    excerpt: search.text().searchable(),
    excerptWords: search.text().searchable().array(),
    content: search.text().searchable(),
    categories: search.text().searchable({ weight: 1.5 }).array(),
    categoryWords: search.text().searchable({ weight: 1.5 }).array(),
    url: search.keyword(),
    image: search.keyword(),
    weight: search.float(),
    salesRank: search.integer().sortable(),
});

export type ListChange =
    | { action: 'upsert'; documents: ListDocument[] }
    | { action: 'delete'; filters: { id: string[] } };

const NoList = z.object({ type: z.literal(MedusaError.Types.NOT_FOUND) });
const NamedDocuments = z.object({
    id: z.union([
        z.string().transform((id) => [id]),
        z.array(z.string()).min(1),
    ]),
});

function changesOf(documents: ListDocument[], goneIds: string[]): ListChange[] {
    return [
        ...(documents.length > 0
            ? [{ action: 'upsert' as const, documents }]
            : []),
        ...(goneIds.length > 0
            ? [{ action: 'delete' as const, filters: { id: goneIds } }]
            : []),
    ];
}

function namedChanges(
    documents: readonly ListDocument[],
    ids: ReadonlySet<string>,
): ListChange[] {
    const found = documents.filter(({ id }) => ids.has(id));
    const foundIds = new Set(found.map(({ id }) => id));
    return changesOf(found, [...ids.difference(foundIds)]);
}

async function readHeld(
    scope: MedusaContainer,
    list: SearchList,
    take: number,
): Promise<{ count: number; documents: SearchDocument[] }> {
    try {
        const { hits, metadata } = await scope.resolve(Modules.SEARCH).search({
            entity: list,
            fields: ['id', ...COMPARED_FIELDS],
            pagination: { take },
        });
        return {
            count: metadata.count ?? hits.length,
            documents: hits.map(({ document, id }) => ({ ...document, id })),
        };
    } catch (error) {
        if (NoList.safeParse(error).success) {
            return { count: 0, documents: [] };
        }
        throw error;
    }
}

function comparable(value: unknown): string {
    const isEmpty = Array.isArray(value) && value.length === 0;
    return JSON.stringify(isEmpty ? null : (value ?? null));
}

function isSame(
    held: SearchDocument | undefined,
    document: ListDocument,
): boolean {
    return COMPARED_FIELDS.every(
        (field) => comparable(held?.[field]) === comparable(document[field]),
    );
}

function languageOfList(list: SearchList): Locale {
    return (
        LOCALES.find((language) => SITE_LISTS[language] === list) ??
        DEFAULT_LOCALE
    );
}

interface Turn {
    readonly menu: Promise<CatalogueReader>;
    readonly pages: Map<Locale, Promise<ListDocument[] | null>>;
}

const turns = new AsyncLocalStorage<Turn>();

export function withOneReading<Result>(
    scope: MedusaContainer,
    work: () => Promise<Result>,
): Promise<Result> {
    return turns.run(
        { menu: readAhead(openCatalogue(scope)), pages: new Map() },
        work,
    );
}

async function readMenuDocuments(
    scope: MedusaContainer,
    language: Locale,
): Promise<ListDocument[]> {
    const readIn = await (turns.getStore()?.menu ?? openCatalogue(scope));
    return menuDocuments(await readIn(language), language);
}

async function askPagesOrNothing(
    language: Locale,
): Promise<ListDocument[] | null> {
    try {
        return await readPageDocuments(language);
    } catch (error) {
        captureError(
            new Error('The pages for the search cannot be read', {
                cause: error,
            }),
            { fields: { language }, tag: 'search' },
        );
        return null;
    }
}

function readPagesOrNothing(language: Locale): Promise<ListDocument[] | null> {
    const known = turns.getStore()?.pages;
    const pages = known?.get(language) ?? askPagesOrNothing(language);
    known?.set(language, pages);
    return pages;
}

async function readPagesToFill(
    language: Locale,
    counting: ReturnType<typeof readHeld>,
): Promise<ListDocument[]> {
    const { count } = await counting;
    return count > 0
        ? readPageDocuments(language)
        : ((await readPagesOrNothing(language)) ?? []);
}

async function readDifferences(
    scope: MedusaContainer,
    list: SearchList,
): Promise<ListChange[]> {
    const language = languageOfList(list);
    const [pages, dishes, held] = await Promise.all([
        list === SearchList.Dishes ? [] : readPagesOrNothing(language),
        readMenuDocuments(scope, language),
        readHeld(scope, list, LARGEST_LIST),
    ]);
    const documents = [...dishes, ...(pages ?? [])];
    if (held.count > held.documents.length) {
        throw new Error(`The list "${list}" holds more than can be compared.`);
    }
    const heldById = new Map(held.documents.map((one) => [one.id, one]));
    const wantedIds = new Set(documents.map(({ id }) => id));
    return changesOf(
        documents.filter(
            (document) => !isSame(heldById.get(document.id), document),
        ),
        [...heldById.keys()].filter(
            (id) =>
                !wantedIds.has(id) &&
                (pages !== null || !id.startsWith(PAGE_PREFIX)),
        ),
    );
}

async function readAll(
    scope: MedusaContainer,
    list: SearchList,
    lastId: string,
): Promise<ListChange[]> {
    const language = languageOfList(list);
    const counting = readHeld(scope, list, 1);
    const [{ count }, dishes, pages] = await Promise.all([
        counting,
        readMenuDocuments(scope, language),
        list === SearchList.Dishes ? [] : readPagesToFill(language, counting),
    ]);
    const documents = [...dishes, ...pages];
    if (count >= SMALLEST_COMPARED_LIST && documents.length < count / 2) {
        throw Object.assign(
            new MedusaError(
                MedusaError.Types.UNEXPECTED_STATE,
                `The list "${list}" would lose too many documents.`,
                TOO_FEW_DOCUMENTS,
            ),
            { found: documents.length, present: count },
        );
    }
    return changesOf(
        documents
            .filter(({ id }) => id > lastId)
            .toSorted(({ id: one }, { id: other }) => (one < other ? -1 : 1)),
        [],
    );
}

export async function fingerprintLists(
    scope: MedusaContainer,
): Promise<string | null> {
    const lists = await Promise.all(
        LOCALES.map(async (language) => {
            const [pages, dishes] = await Promise.all([
                readPagesOrNothing(language),
                readMenuDocuments(scope, language),
            ]);
            return (
                pages &&
                [...dishes, ...pages]
                    .map((document) => [
                        document.id,
                        ...COMPARED_FIELDS.map((field) =>
                            comparable(document[field]),
                        ),
                    ])
                    .toSorted(([one = ''], [other = '']) =>
                        one < other ? -1 : 1,
                    )
            );
        }),
    );
    return lists.includes(null) ? null : fingerprintOf(lists);
}

export async function* fillList(
    scope: MedusaContainer,
    list: SearchList,
    {
        catchup,
        filters,
        last_key: lastId = '',
    }: Pick<SearchSeedContext, 'catchup' | 'filters' | 'last_key'>,
): AsyncGenerator<ListChange[]> {
    if (filters) {
        const { id } = NamedDocuments.parse(filters);
        yield namedChanges(
            await readMenuDocuments(scope, languageOfList(list)),
            new Set(id),
        );
    } else if (catchup) {
        yield await readDifferences(scope, list);
    } else {
        yield await readAll(scope, list, lastId);
    }
}

function touchedIds(menu: Menu, event: unknown): Set<string> {
    const { categoryIds, dishIds, packageIds } =
        SHOP_EVENT_CONTENT[ShopEvent.DishChanged].parse(event);
    const dishes = new Set([
        ...dishIds,
        ...menu.dishes
            .filter((dish) =>
                dish.categoryIds.some((id) => categoryIds.includes(id)),
            )
            .map(({ id }) => id),
    ]);
    const packages = menu.packages
        .filter(({ items }) => items.some(({ dishId }) => dishes.has(dishId)))
        .map(({ id }) => id);
    return new Set([...dishes, ...packageIds, ...packages]);
}

const openedFor = new WeakMap<object, Promise<CatalogueReader>>();

function openOncePerEvent(
    scope: MedusaContainer,
    event: object,
): Promise<CatalogueReader> {
    const opened = openedFor.get(event) ?? openCatalogue(scope);
    openedFor.set(event, opened);
    return opened;
}

export async function followDishes(
    scope: MedusaContainer,
    event: Pick<Event, 'data'>,
    language: Locale = DEFAULT_LOCALE,
): Promise<ListChange[]> {
    const readIn = await openOncePerEvent(scope, event);
    const menu = await readIn(language);
    return namedChanges(
        menuDocuments(menu, language),
        touchedIds(menu, event.data),
    );
}
