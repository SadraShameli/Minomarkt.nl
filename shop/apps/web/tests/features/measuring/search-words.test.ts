import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { measureTypedWord } from '~/features/measuring/search-words';

const { measureSearch } = vi.hoisted(() => ({ measureSearch: vi.fn() }));

vi.mock('~/features/measuring/events', () => ({ measureSearch }));

function type(word: string, pause = 1200): void {
    measureTypedWord(word);
    vi.advanceTimersByTime(pause);
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    measureTypedWord('');
    measureSearch.mockClear();
    vi.useRealTimers();
});

describe('search words', () => {
    it('waits until typing stopped for 1.2 seconds', () => {
        type('pi', 1199);
        type('Pizza', 1199);
        expect(measureSearch).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(measureSearch.mock.calls).toEqual([['pizza']]);
    });

    it('sends no word twice in a row', () => {
        type('pizza');
        type('PIZZA ');
        type('pasta');
        type('pizza');
        expect(measureSearch.mock.calls.flat()).toEqual([
            'pizza',
            'pasta',
            'pizza',
        ]);
    });

    it('starts again after an emptied field', () => {
        type('pizza');
        type('');
        type('pizza');
        expect(measureSearch).toHaveBeenCalledTimes(2);
    });

    it.each([
        'p',
        'jan@example.test',
        'jan@',
        '0612345678',
        '06 12 34 56 78',
        '+31 6 1234 5678',
        '020-000 12 34',
        'bel 0612345678',
    ])('does not send %s', (word) => {
        type(word);
        expect(measureSearch).not.toHaveBeenCalled();
    });

    it.each(['7up', 'menu 12', 'cola 330'])('does send %s', (word) => {
        type(word);
        expect(measureSearch).toHaveBeenCalledOnce();
    });
});
