import { choiceGroups } from '@minomarkt/infra/start-data/data/choices';
import { categories, dishes } from '@minomarkt/infra/start-data/data/dishes';
import { packages } from '@minomarkt/infra/start-data/data/packages';
import {
    articles,
    GONE_DISH,
    pages,
    partnerLogos,
    questionGroups,
    questions,
    quotes,
    topics,
} from '@minomarkt/infra/start-data/data/pages';
import { photos } from '@minomarkt/infra/start-data/data/photos';
import { Menu } from '@minomarkt/shared/shapes/catalogue';
import type { CollectionSlug, Payload } from 'payload';

import { ShopItemKind } from '~/content/fields/shop-items';
import { environment } from '~/environment';

import { findOne, tellSkipped } from './tools';

const LONGEST_ANSWER_MS = 30_000;

class NotThereYet extends Error {}

export interface Finder {
    readonly record: (
        collection: CollectionSlug,
        key: string,
    ) => Promise<number>;
    readonly shopItem: (kind: ShopItemKind, key: string) => string;
}

interface Place {
    readonly field: string;
    readonly value: string;
}

export function photoAddress(file: string): string {
    return `/wp-content/uploads/proefkeuken/${file}`;
}

export function pageAddressOf(address: string): string {
    return address === '/' ? address : address.replaceAll(/^\/|\/$/g, '');
}

const PLACES: Readonly<Record<string, ReadonlyMap<string, Place>>> = {
    articles: placesOf(articles, 'address', ({ address }) => address),
    logos: placesOf(partnerLogos, 'name', ({ name }) => name),
    media: placesOf(photos, 'oldAddress', ({ file }) => photoAddress(file)),
    pages: placesOf(pages, 'address', ({ address }) => pageAddressOf(address)),
    'question-groups': placesOf(questionGroups, 'name', ({ name }) => name),
    questions: placesOf(questions, 'question', ({ question }) => question),
    quotes: placesOf(quotes, 'name', ({ name }) => name),
    topics: placesOf(topics, 'address', ({ address }) => address),
};

function placesOf<Item extends { readonly key: string }>(
    items: readonly Item[],
    field: string,
    valueOf: (item: Item) => string,
): ReadonlyMap<string, Place> {
    return new Map(
        items.map((item) => [item.key, { field, value: valueOf(item) }]),
    );
}

async function readMenu(): Promise<Menu> {
    const answer = await fetch(
        new URL('/store/shop/menu', environment.MEDUSA_URL),
        {
            headers: {
                'x-publishable-api-key': environment.MEDUSA_PUBLISHABLE_KEY,
                'x-site-key': environment.SITE_KEY,
            },
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        },
    );
    if (!answer.ok) {
        throw new Error(`Medusa gave no menu: ${answer.status}.`);
    }
    return Menu.parse(await answer.json());
}

export function makeRecordFinder(payload: Payload): Finder['record'] {
    return async (collection, key) => {
        const place = PLACES[collection]?.get(key);
        const record =
            place &&
            (await findOne(payload, collection, {
                [place.field]: { equals: place.value },
            }));
        if (record === undefined) {
            throw new NotThereYet(`${collection} ${key}`);
        }
        return Number(record.id);
    };
}

export async function makeFinder(payload: Payload): Promise<Finder> {
    const menu = await readMenu();
    const idsOf = (
        wanted: readonly { readonly address: string; readonly key: string }[],
        found: readonly { readonly address: string; readonly id: string }[],
    ) =>
        new Map(
            wanted.flatMap(({ address, key }) => {
                const item = found.find((one) => one.address === address);
                return item === undefined ? [] : [[key, item.id] as const];
            }),
        );
    const items: Partial<Record<ShopItemKind, ReadonlyMap<string, string>>> = {
        [ShopItemKind.Category]: idsOf(categories, menu.categories),
        [ShopItemKind.ChoiceGroup]: new Map(
            choiceGroups.flatMap(({ key, title }) => {
                const user = dishes.find((dish) =>
                    dish.choiceGroups.includes(key),
                );
                const group = menu.dishes
                    .find(({ address }) => address === user?.address)
                    ?.choiceGroups.find((one) => one.title === title);
                return group === undefined ? [] : [[key, group.id] as const];
            }),
        ),
        [ShopItemKind.Dish]: new Map([
            ...idsOf(dishes, menu.dishes),
            [GONE_DISH, GONE_DISH],
        ]),
        [ShopItemKind.Package]: idsOf(packages, menu.packages),
    };
    return {
        record: makeRecordFinder(payload),
        shopItem: (kind, key) => {
            const id = items[kind]?.get(key);
            if (id === undefined) {
                throw new NotThereYet(`${kind} ${key}`);
            }
            return id;
        },
    };
}

export async function orSkip<Result>(
    what: string,
    work: () => Promise<Result>,
): Promise<Result | null> {
    try {
        return await work();
    } catch (error) {
        if (!(error instanceof NotThereYet)) {
            throw error;
        }
        tellSkipped(`${what}, want er is nog geen ${error.message}`);
        return null;
    }
}
