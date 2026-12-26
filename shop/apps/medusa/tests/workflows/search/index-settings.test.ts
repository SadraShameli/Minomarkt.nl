import { describe, expect, it } from 'vitest';

import { AlgoliaOptions } from '../../../src/modules/algolia/put-settings.ts';
import { COMPOUNDS } from '../../../src/workflows/search/compounds.ts';
import {
    ALGOLIA_OPTIONS,
    EXACT_WORDS,
} from '../../../src/workflows/search/index-settings.ts';

function partsOf(wanted: string): string[] | undefined {
    return COMPOUNDS.find(({ word }) => word === wanted)?.decomposition;
}

describe('the settings of the list at Algolia', () => {
    it('are those of the current shop, plus the splitting of words', () => {
        expect(ALGOLIA_OPTIONS.settings).toEqual({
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
            queryLanguages: ['nl'],
            indexLanguages: ['nl'],
            decompoundedAttributes: {
                nl: ['dishName', 'title', 'excerpt', 'categories'],
            },
            ignorePlurals: true,
            removeStopWords: true,
            removeWordsIfNoResults: 'allOptional',
            typoTolerance: 'min',
            disableTypoToleranceOnWords: ['vegan', 'veganistisch', 'halal'],
        });
    });

    it('are accepted by our own provider', () => {
        expect(AlgoliaOptions.parse(ALGOLIA_OPTIONS)).toEqual(ALGOLIA_OPTIONS);
    });
});

describe('the synonyms at Algolia', () => {
    it('go from one word to other single words', () => {
        expect(ALGOLIA_OPTIONS.synonyms).toContainEqual({
            objectID: 'vis-tonijn-garnalen-mosselen-ansjovis',
            type: 'altCorrection1',
            word: 'vis',
            corrections: ['tonijn', 'garnalen', 'mosselen', 'ansjovis'],
        });
        for (const { corrections, word } of ALGOLIA_OPTIONS.synonyms) {
            expect([word, ...(corrections ?? [])].join('')).not.toContain(' ');
            expect(corrections).not.toHaveLength(0);
        }
    });

    it('each have a number of their own', () => {
        const ids = ALGOLIA_OPTIONS.synonyms.map(({ objectID }) => objectID);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it.each(EXACT_WORDS)('hold no other word for %s', (exact) => {
        expect(JSON.stringify(ALGOLIA_OPTIONS.synonyms)).not.toContain(exact);
    });
});

describe('the compound words', () => {
    it.each([
        ['kipshoarma', ['kip', 'shoarma']],
        ['kippenbout', ['kippen', 'bout']],
        ['shoarmaschotel', ['shoarma', 'schotel']],
        ['cheeseburger', ['cheese', 'burger']],
        ['energiedrank', ['energie', 'drank']],
        ['hamburger', ['hamburger']],
    ])('split %s', (word, parts) => {
        expect(partsOf(word)).toEqual(parts);
    });

    it('have parts that together are the word', () => {
        for (const { decomposition, word } of COMPOUNDS) {
            expect(decomposition.join('')).toBe(word);
        }
    });

    it('name each word once', () => {
        const words = COMPOUNDS.map(({ word }) => word);
        expect(new Set(words).size).toBe(words.length);
    });
});
