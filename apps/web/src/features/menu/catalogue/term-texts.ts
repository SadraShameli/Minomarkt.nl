import type { Category, Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import {
    categoryDescription,
    type InLanguage,
    inSentence,
    type Place,
    tagDescription,
    termDescription,
} from '~/features/findability';
import type { Translator } from '~/lib/i18n/translator';

import type { PlaceTexts } from './catalogue-screen';
import { type CataloguePlace, PlaceKind } from './selection';

export const PlaceSort = {
    Category: 'category',
    Tag: 'tag',
    Term: 'term',
} as const;

export type FoundPlace =
    | { readonly category: Category; readonly kind: typeof PlaceSort.Category }
    | {
          readonly kind: typeof PlaceSort.Tag;
          readonly tag: Dish['tags'][number];
      }
    | { readonly kind: typeof PlaceSort.Term; readonly term: Term };

const TERM_KINDS = {
    [PlaceKind.Allergen]: TermKind.Allergen,
    [PlaceKind.Diet]: TermKind.Diet,
    [PlaceKind.Ingredient]: TermKind.Ingredient,
} as const;

function headingOfTerm(
    { kind, name }: Term,
    t: Translator<'menu.headings'>,
    locale: Locale,
): string {
    const written = inSentence(name, locale);
    switch (kind) {
        case TermKind.Allergen: {
            return t('allergen', { name: written });
        }
        case TermKind.Ingredient: {
            return t('ingredient', { name: written });
        }
        case TermKind.Diet: {
            return name;
        }
    }
}

export function findPlace(
    place: CataloguePlace,
    { categories, dishes, terms }: Menu,
): FoundPlace | null {
    if (place.kind === PlaceKind.Tag) {
        const tag = dishes
            .flatMap(({ tags }) => tags)
            .find(({ address }) => address === place.address);
        return tag ? { kind: PlaceSort.Tag, tag } : null;
    }
    if (place.kind === PlaceKind.Category) {
        const category = categories.find(
            ({ address }) => address === place.address,
        );
        return category ? { category, kind: PlaceSort.Category } : null;
    }
    const wanted = TERM_KINDS[place.kind];
    const term = terms.find(
        ({ address, kind }) => kind === wanted && address === place.address,
    );
    return term ? { kind: PlaceSort.Term, term } : null;
}

export function placeTexts(
    found: FoundPlace,
    place: Place,
    t: Translator<'menu.headings'>,
    language: InLanguage,
): PlaceTexts {
    switch (found.kind) {
        case PlaceSort.Category: {
            const { name, text } = found.category;
            return {
                heading: t('category', { name }),
                text:
                    text.trim() ||
                    categoryDescription(
                        { name, searchDescription: '', text: '' },
                        place,
                        language,
                    ),
                title: name,
            };
        }
        case PlaceSort.Tag: {
            return {
                heading: found.tag.name,
                text: tagDescription(found.tag.name, language),
                title: found.tag.name,
            };
        }
        case PlaceSort.Term: {
            const { term } = found;
            return {
                heading: headingOfTerm(term, t, language.locale),
                text: term.text.trim() || termDescription(term, language),
                title: term.name,
            };
        }
    }
}
