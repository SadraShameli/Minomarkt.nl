import { DEFAULT_LOCALE, Locale } from '@minomarkt/shared/values/locale';
import type { IndexSettings, SynonymHit } from 'algoliasearch';

import type { AlgoliaOptions } from '~/modules/algolia/put-settings';

import { COMPOUNDS } from './compounds';
import { SYNONYMS } from './synonyms';

const EXACT_IN_EVERY_LANGUAGE = ['vegan', 'halal'] as const;

export const EXACT_WORDS = ['vegan', 'veganistisch', 'halal'] as const;

const SPLIT_LANGUAGES: ReadonlySet<Locale> = new Set([
    Locale.Dutch,
    Locale.German,
]);

const SHARED_SETTINGS: IndexSettings = {
    searchableAttributes: [
        'dishName',
        'title,titleWords',
        'categories,categoryWords',
        'excerpt,excerptWords',
        'unordered(content)',
    ],
    attributesForFaceting: ['filterOnly(group)'],
    ranking: [
        'typo',
        'geo',
        'words',
        'filters',
        'attribute',
        'desc(weight)',
        'proximity',
        'exact',
        'custom',
    ],
    customRanking: ['desc(weight)', 'asc(salesRank)'],
    attributesToRetrieve: [
        'title',
        'group',
        'groupTitle',
        'excerpt',
        'url',
        'image',
    ],
    unretrievableAttributes: [
        'salesRank',
        'dishName',
        'titleWords',
        'categoryWords',
        'excerptWords',
    ],
    attributesToHighlight: ['title'],
    attributesToSnippet: [],
    ignorePlurals: true,
    removeStopWords: true,
    removeWordsIfNoResults: 'allOptional',
    typoTolerance: 'min',
};

function settingsFor(language: Locale): IndexSettings {
    return {
        ...SHARED_SETTINGS,
        queryLanguages: [language],
        indexLanguages: [language],
        ...(SPLIT_LANGUAGES.has(language) && {
            decompoundedAttributes: {
                [language]: ['dishName', 'title', 'excerpt', 'categories'],
            },
        }),
        disableTypoToleranceOnWords: [
            ...(language === DEFAULT_LOCALE
                ? EXACT_WORDS
                : EXACT_IN_EVERY_LANGUAGE),
        ],
    };
}

function isOneWord(words: string): boolean {
    return !words.includes(' ');
}

function synonymHits(): SynonymHit[] {
    return SYNONYMS.flatMap(({ found, term }) => {
        const corrections = found.filter(isOneWord);
        return isOneWord(term) && corrections.length > 0
            ? [
                  {
                      objectID: [term, ...found].join('-').replaceAll(' ', '-'),
                      type: 'altCorrection1' as const,
                      word: term,
                      corrections,
                  },
              ]
            : [];
    });
}

export function algoliaOptionsFor(language: Locale): AlgoliaOptions {
    const isDutch = language === DEFAULT_LOCALE;
    return {
        settings: settingsFor(language),
        synonyms: isDutch ? synonymHits() : [],
        compounds: isDutch ? COMPOUNDS : [],
    };
}
