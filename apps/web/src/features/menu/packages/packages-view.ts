import type { Package } from '@minomarkt/shared/shapes/catalogue';
import {
    createLoader,
    createSerializer,
    parseAsInteger,
    parseAsString,
    type SearchParams,
} from 'nuqs/server';

import type { DrawingName } from '~/components/drawings/names';
import type { PackageToOrder } from '~/features/dish';
import { severalValues } from '~/features/menu/catalogue/selection';
import type { PricedPackage } from '~/features/menu/priced-package';
import { cleanWord } from '~/lib/clean-word';
import type { Translator } from '~/lib/i18n/translator';
import { Parameter } from '~/lib/parameters';
import { plainWords } from '~/lib/plain-words';
import { routes } from '~/lib/routes';

import { MOST_TILES } from './tile-plan';

export const PackagesParameter = {
    Categories: Parameter.Category,
    Page: Parameter.Page,
    Word: Parameter.Word,
} as const;

const KEYS = {
    word: PackagesParameter.Word,
    categories: PackagesParameter.Categories,
    page: PackagesParameter.Page,
} as const;

const PARSERS = {
    word: parseAsString.withDefault(''),
    categories: severalValues,
    page: parseAsInteger.withDefault(1),
};

const load = createLoader(PARSERS, { urlKeys: KEYS });
const serialize = createSerializer(PARSERS, { urlKeys: KEYS });

interface DrawnInPackage {
    readonly drawing: DrawingName;
    readonly pieces: number;
    readonly word: string;
}

export interface ShownPackage extends Pick<
    Package,
    'address' | 'id' | 'localAddress' | 'name' | 'photo' | 'squarePhoto'
> {
    readonly categories: readonly string[];
    readonly dishNames: string;
    readonly drawn: readonly DrawnInPackage[];
    readonly holds: string;
    readonly ownWords: string;
    readonly priced: PricedPackage;
    readonly toOrder: PackageToOrder;
}

export interface PackageChoice {
    readonly drawing: DrawingName;
    readonly label: string;
    readonly packed: readonly DrawingName[];
    readonly value: string;
}

export interface PackagesBase {
    readonly choices: readonly PackageChoice[];
    readonly packages: readonly ShownPackage[];
}

interface ShownChoice extends PackageChoice {
    readonly isActive: boolean;
    readonly isAvailable: boolean;
    readonly url: string;
}

export interface PackagesView {
    readonly active: readonly string[];
    readonly addresses: readonly string[];
    readonly advice: string;
    readonly choices: readonly ShownChoice[];
    readonly clearLabel: string;
    readonly count: string;
    readonly isFiltered: boolean;
    readonly packages: readonly ShownPackage[];
    readonly page: number;
    readonly word: string;
}

interface PackagesWords {
    readonly common: Translator<'common'>;
    readonly t: Translator<'menu'>;
}

function matching(
    packages: readonly ShownPackage[],
    word: string,
): readonly ShownPackage[] {
    if (word === '') {
        return packages;
    }
    const words = plainWords(word);
    const hasAll = (text: string): boolean =>
        words.length > 0 && words.every((one) => text.includes(one));
    const byName = packages.filter(({ ownWords }) => hasAll(ownWords));
    return [
        ...byName,
        ...packages.filter(
            (offered) =>
                !byName.includes(offered) && hasAll(offered.dishNames),
        ),
    ];
}

function adviceFor(
    word: string,
    active: readonly string[],
    t: PackagesWords['t'],
): string {
    if (word === '') {
        return t('advice.filter');
    }
    return t(active.length === 0 ? 'advice.word' : 'advice.wordOrClear');
}

export function packagesView(
    { choices, packages }: PackagesBase,
    asked: SearchParams,
    { common, t }: PackagesWords,
): PackagesView {
    const values = load({ ...asked });
    const word = cleanWord(values.word);
    const active = values.categories.filter((address) =>
        choices.some(({ value }) => value !== '' && value === address),
    );
    const matched = matching(packages, word);
    const found = matched.filter(({ categories }) =>
        active.every((address) => categories.includes(address)),
    );
    const possible = new Set(matched.flatMap(({ categories }) => categories));
    const pages = Math.max(1, Math.ceil(found.length / MOST_TILES));
    const page = Math.min(pages, Math.max(1, values.page));
    const start = (page - 1) * MOST_TILES;
    const addressFor = (chosen: string[], toPage = 1): string =>
        serialize(routes.packages, { categories: chosen, page: toPage, word });

    return {
        active,
        addresses: Array.from({ length: pages }, (_, index) =>
            addressFor(active, index + 1),
        ),
        advice: adviceFor(word, active, t),
        choices: choices.map((choice) => {
            const { value } = choice;
            const isEverything = value === '';
            const isActive = isEverything
                ? active.length === 0
                : active.includes(value);
            return {
                ...choice,
                isActive,
                isAvailable: isEverything || isActive || possible.has(value),
                url: addressFor(isEverything ? [] : [value]),
            };
        }),
        clearLabel: common(
            word !== '' && active.length === 0 ? 'clearWord' : 'clearFilters',
        ),
        count: common('count.packages', { count: found.length }),
        isFiltered: word !== '' || active.length > 0,
        packages: found.slice(start, start + MOST_TILES),
        page,
        word,
    };
}
