import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    keepAddressBook,
    type StoredAddressBook,
} from '~/features/addresses/address-book';

function bookOf(...live: string[]): StoredAddressBook {
    return {
        live,
        oldNumbers: [[12, '/contact/']],
        redirects: [],
        removed: ['/voorbij/'],
        temporary: ['/actie/'],
        welcome: null,
    };
}

const ask = vi.fn<() => Promise<unknown>>();

function addressesOf(
    book: ReturnType<ReturnType<typeof keepAddressBook>['read']>,
): string[] | null {
    return book && [...book.live];
}

beforeEach(() => {
    vi.useFakeTimers();
    ask.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the list of addresses', () => {
    it('is not there at a start, and nobody waits for it', async () => {
        ask.mockResolvedValue(bookOf('/'));
        const keeper = keepAddressBook(ask);
        expect(keeper.read()).toBeNull();
        await vi.advanceTimersByTimeAsync(0);
        const book = keeper.read();
        expect(addressesOf(book)).toEqual(['/']);
        expect(book?.oldNumbers.get(12)).toBe('/contact/');
        expect(book?.removed.has('/voorbij/')).toBe(true);
        expect(book?.temporary.has('/actie/')).toBe(true);
        expect(ask).toHaveBeenCalledTimes(1);
    });

    it('is good without the two newest lists, as an older site gives it', async () => {
        ask.mockResolvedValue({ live: ['/'], oldNumbers: [], redirects: [] });
        const book = await keepAddressBook(ask).readAgain();
        expect(addressesOf(book)).toEqual(['/']);
        expect(book?.removed.size).toBe(0);
    });

    it('is taken again after ten seconds, for new and removed pages', async () => {
        ask.mockResolvedValueOnce(bookOf('/', '/oud/'));
        const keeper = keepAddressBook(ask);
        await keeper.readAgain();
        ask.mockResolvedValue(bookOf('/', '/nieuw/'));
        await vi.advanceTimersByTimeAsync(9999);
        expect(addressesOf(keeper.read())).toEqual(['/', '/oud/']);
        expect(ask).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        keeper.read();
        await vi.advanceTimersByTimeAsync(0);
        expect(addressesOf(keeper.read())).toEqual(['/', '/nieuw/']);
        expect(ask).toHaveBeenCalledTimes(2);
    });

    it('is taken at once for an unknown address, once a second', async () => {
        ask.mockResolvedValue(bookOf('/'));
        const keeper = keepAddressBook(ask);
        await keeper.readAgain();
        await vi.advanceTimersByTimeAsync(1000);
        ask.mockResolvedValue(bookOf('/', '/nieuw/'));
        const answers = await Promise.all(
            Array.from({ length: 50 }, () => keeper.readAgain()),
        );
        expect(answers.map(addressesOf)).toEqual(
            answers.map(() => ['/', '/nieuw/']),
        );
        await keeper.readAgain();
        expect(ask).toHaveBeenCalledTimes(2);
    });

    it.each([
        ['no answer', () => ask.mockRejectedValue(new Error('No answer'))],
        ['a wrong answer', () => ask.mockResolvedValue({ live: 7 })],
    ])('stays as it was after %s', async (_name, fail) => {
        ask.mockResolvedValueOnce(bookOf('/'));
        const keeper = keepAddressBook(ask);
        await keeper.readAgain();
        fail();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(addressesOf(await keeper.readAgain())).toEqual(['/']);
        expect(console.error).toHaveBeenCalledTimes(1);
    });
});
