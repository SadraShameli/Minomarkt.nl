import { describe, expect, it } from 'vitest';

import {
    readSearchWords,
    SearchWordsQuestion,
} from '../../../../src/workflows/reports/read/search-words.ts';
import { rowsOf, textOf, titlesOf } from './blocks.ts';
import { DAY, pretendShop } from './pretend-shop.ts';

const NOW = new Date('2027-01-09T13:30:00.000Z');

interface Searched {
    readonly day?: string;
    readonly results?: number;
    readonly times?: number;
    readonly visitor?: string;
    readonly words: string;
}

function report(searched: readonly Searched[], days = 30) {
    const rows = searched.map((row, place) => ({
        day: DAY,
        results: 3,
        times: 1,
        ...row,
        updated_at: new Date(Date.UTC(2027, 0, 9, 0, place)),
    }));
    return readSearchWords(
        pretendShop({ SearchWords: rows }),
        { days },
        NOW,
    );
}

describe('the search words', () => {
    it('show a word without a result in both lists', async () => {
        const words = await report([
            { words: 'pizza', times: 5 },
            { words: 'sushi', times: 7, results: 0 },
        ]);
        expect(rowsOf(words, 'Meest gezocht')).toEqual([
            ['sushi', 7, 0, DAY],
            ['pizza', 5, 3, DAY],
        ]);
        expect(rowsOf(words, 'Zonder resultaat')).toEqual([
            ['sushi', 7, 0, DAY],
        ]);
    });

    it('add up the days and keep the last number of results', async () => {
        const words = await report([
            { words: 'lam', times: 2, results: 0, day: '2027-01-07' },
            { words: 'lam', times: 3, results: 1, day: '2027-01-08' },
        ]);
        expect(rowsOf(words, 'Meest gezocht')).toEqual([
            ['lam', 5, 1, '2027-01-08'],
        ]);
        expect(rowsOf(words, 'Zonder resultaat')).toEqual([]);
    });

    it('take a word in capitals as the same word', async () => {
        const words = await report([
            { words: 'PIZZA', times: 2 },
            { words: 'pizza', times: 1 },
        ]);
        expect(rowsOf(words, 'Meest gezocht')).toEqual([
            ['pizza', 3, 3, DAY],
        ]);
    });

    it('leave out older days and never show a visitor', async () => {
        const words = await report(
            [
                { words: 'soep', day: '2027-01-02' },
                { words: 'wrap', day: '2027-01-03', visitor: 'invented' },
            ],
            7,
        );
        expect(rowsOf(words, 'Meest gezocht')).toEqual([
            ['wrap', 1, 3, '2027-01-03'],
        ]);
        expect(JSON.stringify(words)).not.toContain('invented');
    });

    it('say so when nobody searched', async () => {
        const words = await report([]);
        expect(titlesOf(words)).toEqual(['Zoekwoorden']);
        expect(textOf(words, 'Zoekwoorden')).toBe(
            'Er is in deze periode nog niets gezocht.',
        );
    });
});

describe('the question for search words', () => {
    it.each([0, 91])('refuses %i days', (days) => {
        expect(SearchWordsQuestion.safeParse({ days }).success).toBe(false);
    });

    it('takes 90 days and starts at 30', () => {
        expect(SearchWordsQuestion.parse({ days: '90' })).toEqual({
            days: 90,
        });
        expect(SearchWordsQuestion.parse({})).toEqual({ days: 30 });
    });
});
