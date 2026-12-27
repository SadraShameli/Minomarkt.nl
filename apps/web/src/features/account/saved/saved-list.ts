import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    type Category,
    type Dish,
    DishCard,
    type Menu,
} from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import type { ListChoice } from '~/components/page/list-bar';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

export const SavedParameter = {
    Kind: 'soort',
    Page: 'pagina',
    Search: 'zoek',
} as const;

export interface SavedQuestion {
    readonly kind: string;
    readonly page: number;
    readonly word: string;
}

export interface SavedList {
    readonly choices: readonly ListChoice[];
    readonly dishes: readonly DishCard[];
    readonly isEmpty: boolean;
    readonly pages: number;
    readonly question: SavedQuestion;
    readonly total: number;
}

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;
type NamedCategory = Pick<Category, 'address' | 'id' | 'name' | 'position'>;

const DISHES_PER_PAGE = 9;
const MOST_WORDS = 6;
const SHORTEST_WORD = 2;

const MARKS = /\p{M}/gu;
const BETWEEN_WORDS = /[\s#]+/u;
const ONLY_DIGITS = /^\d+$/;

const PageNumber = z.coerce.number().int().positive().catch(1);
const Word = z.string().trim().catch('');

function plain(text: string): string {
    return text
        .normalize('NFD')
        .replaceAll(MARKS, '')
        .replaceAll('’', "'")
        .toLowerCase();
}

function wordsOf(search: string): string[] {
    const words = plain(search)
        .split(BETWEEN_WORDS)
        .filter(
            (word) => ONLY_DIGITS.test(word) || word.length >= SHORTEST_WORD,
        );
    return [...new Set(words)].slice(0, MOST_WORDS);
}

export function askedSaved(params: SearchParams): SavedQuestion {
    return {
        kind: Word.parse(params[SavedParameter.Kind]),
        page: PageNumber.parse(params[SavedParameter.Page]),
        word: Word.parse(params[SavedParameter.Search]),
    };
}

export function savedListAddress({
    kind = '',
    page = 1,
    word = '',
}: Partial<SavedQuestion>): string {
    const parameters = new URLSearchParams([
        ...(word === '' ? [] : [[SavedParameter.Search, word]]),
        ...(kind === '' ? [] : [[SavedParameter.Kind, kind]]),
        ...(page === 1 ? [] : [[SavedParameter.Page, String(page)]]),
    ]).toString();
    const address = accountAddress(AccountSection.Saved);
    return parameters === '' ? address : `${address}?${parameters}`;
}

function kindsOf(
    dishes: readonly Dish[],
    categories: readonly NamedCategory[],
): NamedCategory[] {
    const used = new Set(dishes.flatMap(({ categoryIds }) => categoryIds));
    return categories
        .filter(({ id }) => used.has(id))
        .toSorted((one, other) => one.position - other.position);
}

function choicesOf(
    kinds: readonly NamedCategory[],
    available: ReadonlySet<Id>,
    { kind: chosen, word }: SavedQuestion,
): ListChoice[] {
    return [
        {
            isActive: chosen === '',
            isAvailable: true,
            label: 'Alles',
            url: savedListAddress({ word }),
            value: '',
        },
        ...kinds.map(({ address, id, name }) => ({
            isActive: address === chosen,
            isAvailable: address === chosen || available.has(id),
            label: name,
            url: savedListAddress({ kind: address, word }),
            value: address,
        })),
    ];
}

export function savedListOf(
    { categories, dishes }: Pick<Menu, 'categories' | 'dishes'>,
    dishIds: readonly Id[],
    asked: SavedQuestion,
): SavedList {
    const saved = dishIds.flatMap(
        (dishId) =>
            dishes.find(
                ({ hiddenFromList, id }) => id === dishId && !hiddenFromList,
            ) ?? [],
    );
    const kinds = kindsOf(saved, categories);
    const chosen = kinds.find(({ address }) => address === asked.kind);
    const words = wordsOf(asked.word);
    const found = saved.filter(({ name }) => {
        const text = plain(name);
        return words.every((word) => text.includes(word));
    });
    const shown = chosen
        ? found.filter(({ categoryIds }) => categoryIds.includes(chosen.id))
        : found;
    const pages = Math.max(1, Math.ceil(shown.length / DISHES_PER_PAGE));
    const question = {
        kind: chosen?.address ?? '',
        page: Math.min(asked.page, pages),
        word: asked.word,
    };
    const start = (question.page - 1) * DISHES_PER_PAGE;

    return {
        choices: choicesOf(
            kinds,
            new Set(found.flatMap(({ categoryIds }) => categoryIds)),
            question,
        ),
        dishes: shown
            .slice(start, start + DISHES_PER_PAGE)
            .map((dish) => DishCard.parse(dish)),
        isEmpty: saved.length === 0,
        pages,
        question,
        total: shown.length,
    };
}

export function emptyAdvice({ kind, word }: SavedQuestion): string {
    if (word === '') {
        return 'Kies een ander filter.';
    }
    return kind === ''
        ? 'Probeer een ander woord.'
        : 'Probeer een ander woord of wis de filters.';
}

export function clearLabel({ kind, word }: SavedQuestion): string {
    return word !== '' && kind === '' ? 'Wis zoekwoord' : 'Wis filters';
}
