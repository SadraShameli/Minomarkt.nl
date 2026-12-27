import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    Dish,
    Menu,
    Package,
    Photo,
} from '@minomarkt/shared/shapes/catalogue';

import type { Translator } from '~/lib/i18n/translator';

import { type ChosenFilter, clearedAddress } from './category-rows';
import type { CatalogueBook, Selection } from './selection';

const FIRST_SENTENCE = /^.+?[.!?؟](?=\s|$)/su;
const BETWEEN_PARAGRAPHS = /\n\s*\n/u;
const MOST_PACKAGES = 6;

export function splitText(text: string): {
    readonly first: string;
    readonly rest: readonly string[];
} {
    const whole = text.trim();
    const first = FIRST_SENTENCE.exec(whole)?.[0] ?? whole;
    return {
        first: first.replaceAll(/\s+/gu, ' '),
        rest: whole
            .slice(first.length)
            .split(BETWEEN_PARAGRAPHS)
            .map((part) => part.trim())
            .filter(Boolean),
    };
}

export function emptyNotice(
    selection: Selection,
    chosen: readonly ChosenFilter[],
    isAnswered: boolean,
    book: CatalogueBook,
    t: Translator<'menu'>,
    common: Translator<'common'>,
) {
    const hasFilters = chosen.length > 0;
    const isSearched = selection.word !== '';
    const wayOut = {
        clearLabel: common(
            isSearched && !hasFilters ? 'clearWord' : 'clearFilters',
        ),
        url: clearedAddress(selection, chosen, book),
    };
    if (!isAnswered) {
        return {
            ...wayOut,
            text: t('catalogue.failed.text'),
            title: t('catalogue.failed.title'),
        };
    }
    const advice = t(hasFilters ? 'advice.wordOrFewer' : 'advice.word');
    return {
        ...wayOut,
        text: isSearched ? advice : t('advice.fewerOrOther'),
        title: t('noDishes'),
    };
}

export function fittingPackages(
    { categories, dishes, packages }: Menu,
    chosenIds: readonly Id[],
    selection: Selection,
): Package[] {
    const offered =
        chosenIds.length === 0
            ? packages
            : chosenIds.flatMap(
                  (id) => packages.find((one) => one.id === id) ?? [],
              );
    const wanted = new Set(
        categories
            .filter(({ address }) => selection.categories.includes(address))
            .map(({ id }) => id),
    );
    const fitting = offered.filter(({ items }) =>
        items.some(({ dishId }) =>
            dishes
                .find(({ id }) => id === dishId)
                ?.categoryIds.some((id) => wanted.has(id)),
        ),
    );
    return (fitting.length > 0 ? fitting : offered).slice(0, MOST_PACKAGES);
}

export function aboutPhoto(
    listed: readonly Dish[],
    found: readonly Dish[],
    isOfPlace: boolean,
): Photo | null {
    const own = isOfPlace
        ? found.find(({ photo }) => photo !== null)?.photo
        : undefined;
    const favourite = listed
        .filter(({ photo }) => photo !== null)
        .toSorted(
            (one, other) =>
                (one.salesRank ?? Number.MAX_SAFE_INTEGER) -
                (other.salesRank ?? Number.MAX_SAFE_INTEGER),
        )[0]?.photo;
    return own ?? favourite ?? null;
}
