import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Category, Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import type { SearchParams } from 'nuqs/server';
import * as z from 'zod';

import type { ListChoice } from '~/components/page/list-bar';
import type { AccountTexts } from '~/features/account/account-texts';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';
import { Parameter } from '~/lib/parameters';
import { ShownDish } from '~/features/menu/shown-dish';
import { plainText, plainWords } from '~/lib/plain-words';

export interface SavedQuestion {
    readonly kind: string;
    readonly page: number;
    readonly word: string;
}

export interface SavedList {
    readonly choices: readonly ListChoice[];
    readonly dishes: readonly ShownDish[];
    readonly isEmpty: boolean;
    readonly pages: number;
    readonly question: SavedQuestion;
    readonly total: number;
}

type NamedCategory = Pick<Category, 'address' | 'id' | 'name' | 'position'>;

const DISHES_PER_PAGE = 9;

const PageNumber = z.coerce.number().int().positive().catch(1);
const Word = z.string().trim().catch('');

export function askedSaved(params: SearchParams): SavedQuestion {
    return {
        kind: Word.parse(params[Parameter.Kind]),
        page: PageNumber.parse(params[Parameter.Page]),
        word: Word.parse(params[Parameter.Word]),
    };
}

export function savedListAddress({
    kind = '',
    page = 1,
    word = '',
}: Partial<SavedQuestion>): string {
    const parameters = new URLSearchParams([
        ...(word === '' ? [] : [[Parameter.Word, word]]),
        ...(kind === '' ? [] : [[Parameter.Kind, kind]]),
        ...(page === 1 ? [] : [[Parameter.Page, String(page)]]),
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
    t: AccountTexts,
    kinds: readonly NamedCategory[],
    available: ReadonlySet<Id>,
    { kind: chosen, word }: SavedQuestion,
): ListChoice[] {
    return [
        {
            isActive: chosen === '',
            isAvailable: true,
            label: t('frame.everything'),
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
    t: AccountTexts,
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
    const words = plainWords(asked.word);
    const found = saved.filter(({ name }) => {
        const text = plainText(name);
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
            t,
            kinds,
            new Set(found.flatMap(({ categoryIds }) => categoryIds)),
            question,
        ),
        dishes: shown
            .slice(start, start + DISHES_PER_PAGE)
            .map((dish) => ShownDish.parse(dish)),
        isEmpty: saved.length === 0,
        pages,
        question,
        total: shown.length,
    };
}
