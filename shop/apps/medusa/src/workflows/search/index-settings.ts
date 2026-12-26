import type { IndexSettings, SynonymHit } from 'algoliasearch';

import type { AlgoliaOptions } from '../../modules/algolia/put-settings.ts';
import { COMPOUNDS } from './compounds.ts';
import { SYNONYMS } from './synonyms.ts';

const LANGUAGE = 'nl';

export const EXACT_WORDS = ['vegan', 'veganistisch', 'halal'] as const;

const INDEX_SETTINGS: IndexSettings = {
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
    queryLanguages: [LANGUAGE],
    indexLanguages: [LANGUAGE],
    decompoundedAttributes: {
        [LANGUAGE]: ['dishName', 'title', 'excerpt', 'categories'],
    },
    ignorePlurals: true,
    removeStopWords: true,
    removeWordsIfNoResults: 'allOptional',
    typoTolerance: 'min',
    disableTypoToleranceOnWords: [...EXACT_WORDS],
};

function isOneWord(words: string): boolean {
    return !words.includes(' ');
}

function synonymHits(): SynonymHit[] {
    return SYNONYMS.flatMap(({ found, term }) => {
        const corrections = found.filter(isOneWord);
        return isOneWord(term) && corrections.length > 0
            ? [
                  {
                      objectID: [term, ...found]
                          .join('-')
                          .replaceAll(' ', '-'),
                      type: 'altCorrection1' as const,
                      word: term,
                      corrections,
                  },
              ]
            : [];
    });
}

export const ALGOLIA_OPTIONS: AlgoliaOptions = {
    settings: INDEX_SETTINGS,
    synonyms: synonymHits(),
    compounds: COMPOUNDS,
};
