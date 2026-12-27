import type { Category, Menu } from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { TermKind } from '@minomarkt/shared/values/catalogue';

import {
    categoryDescription,
    inSentence,
    tagDescription,
    termDescription,
} from '~/features/findability';

import type { PlaceTexts } from './catalogue-screen';
import {
    type CatalogueBook,
    type CataloguePlace,
    nameOf,
    PlaceKind,
} from './selection';

export const PlaceSort = {
    Category: 'category',
    Tag: 'tag',
    Term: 'term',
} as const;

export type FoundPlace =
    | { readonly category: Category; readonly kind: typeof PlaceSort.Category }
    | { readonly kind: typeof PlaceSort.Tag; readonly name: string }
    | { readonly kind: typeof PlaceSort.Term; readonly term: Term };

const TERM_KINDS = {
    [PlaceKind.Allergen]: TermKind.Allergen,
    [PlaceKind.Diet]: TermKind.Diet,
    [PlaceKind.Ingredient]: TermKind.Ingredient,
} as const;

function headingOfTerm({ kind, name }: Term): string {
    switch (kind) {
        case TermKind.Allergen: {
            return `Gerechten met geregistreerd allergeen: ${inSentence(name)}`;
        }
        case TermKind.Ingredient: {
            return `Gerechten met ${inSentence(name)}`;
        }
        case TermKind.Diet: {
            return name;
        }
    }
}

export function findPlace(
    place: CataloguePlace,
    { categories, terms }: Menu,
    book: CatalogueBook,
): FoundPlace | null {
    if (place.kind === PlaceKind.Tag) {
        return { kind: PlaceSort.Tag, name: nameOf(book, place) };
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
    place: Pick<CompanyForSite['address'], 'city' | 'locality'>,
): PlaceTexts {
    switch (found.kind) {
        case PlaceSort.Category: {
            const { name, text } = found.category;
            return {
                heading: `${name} bestellen`,
                text:
                    text.trim() ||
                    categoryDescription(
                        { name, searchDescription: '', text: '' },
                        place,
                    ),
                title: name,
            };
        }
        case PlaceSort.Tag: {
            return {
                heading: found.name,
                text: tagDescription(found.name),
                title: found.name,
            };
        }
        case PlaceSort.Term: {
            const { term } = found;
            return {
                heading: headingOfTerm(term),
                text: term.text.trim() || termDescription(term),
                title: term.name,
            };
        }
    }
}
