import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { countSearchWord } from '../../../src/workflows/search/count-search-word.ts';

const count = vi.fn();
const scope = {
    resolve: () => ({ countSearchWord: count }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T23:30:00.000Z') });
    count.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('counting a word of the search page', () => {
    it('keeps only day, words and number of results', async () => {
        await countSearchWord(scope, { word: 'Pizza  met KIP', results: 4 });
        expect(count.mock.calls).toEqual([
            [{ day: '2027-01-10', words: 'pizza met kip', results: 4 }],
        ]);
    });

    it.each([
        'noor@example.test',
        '06 12345678',
        '+31 6 12 34 56 78',
        'bel 0612345678',
        '020-1234567',
    ])('does not keep "%s"', async (word) => {
        await countSearchWord(scope, { word, results: 0 });
        expect(count).not.toHaveBeenCalled();
    });

    it.each(['menu 2 personen', 'pizza 30 cm', '7up'])(
        'keeps "%s"',
        async (word) => {
            await countSearchWord(scope, { word, results: 1 });
            expect(count).toHaveBeenCalledTimes(1);
        },
    );
});
