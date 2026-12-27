import { logger } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    keepAddressBook,
    type StoredAddressBook,
} from '~/features/addresses/address-book';

function bookOf(...live: string[]): StoredAddressBook {
    return {
        former: [],
        live,
        local: [['/product/friet/', { en: '/product/fries/' }]],
        redirects: [],
        removed: ['/voorbij/'],
        temporary: ['/actie/'],
        welcome: null,
    };
}

const ask = vi.fn<(isFirst: boolean) => Promise<unknown>>();

function addressesOf(
    book: ReturnType<ReturnType<typeof keepAddressBook>['read']>,
): string[] | null {
    return book && [...book.live];
}

beforeEach(() => {
    vi.useFakeTimers();
    ask.mockReset();
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the list of addresses', () => {
    it('knows the words of every language, and one without them', async () => {
        ask.mockResolvedValueOnce(bookOf('/product/friet/'));
        const book = await keepAddressBook(ask).open();
        expect(book?.dutch.get('/product/fries/')).toBe('/product/friet/');
        expect(book?.local.get('/product/friet/')).toEqual({
            en: '/product/fries/',
        });
        ask.mockResolvedValueOnce({ live: ['/'], redirects: [] });
        expect((await keepAddressBook(ask).open())?.local.size).toBe(0);
    });

    it('is waited for at a start, by everybody with one question', async () => {
        ask.mockResolvedValue(bookOf('/'));
        const keeper = keepAddressBook(ask);
        const books = await Promise.all([keeper.open(), keeper.open()]);
        expect(books.map(addressesOf)).toEqual([['/'], ['/']]);
        expect(ask).toHaveBeenCalledTimes(1);
    });

    it('may take longer as long as there is no list at all', async () => {
        ask.mockRejectedValueOnce(new Error('No answer'));
        ask.mockResolvedValue(bookOf('/'));
        const keeper = keepAddressBook(ask);
        for (let time = 0; time < 3; time += 1) {
            await keeper.open();
            await vi.advanceTimersByTimeAsync(3_600_000);
        }
        expect(ask.mock.calls).toEqual([[true], [true], [false]]);
    });

    it('is given at once after a quiet minute, and asked behind it', async () => {
        ask.mockResolvedValueOnce(bookOf('/', '/oud/'));
        const keeper = keepAddressBook(ask);
        await keeper.open();
        ask.mockReturnValue(new Promise(() => undefined));
        await vi.advanceTimersByTimeAsync(60_000);
        expect(addressesOf(await keeper.open())).toEqual(['/', '/oud/']);
        expect(ask).toHaveBeenCalledTimes(2);
    });

    it('is waited for again after an hour without visitors', async () => {
        ask.mockResolvedValueOnce(bookOf('/', '/oud/'));
        const keeper = keepAddressBook(ask);
        await keeper.open();
        ask.mockResolvedValue(bookOf('/', '/nieuw/'));
        await vi.advanceTimersByTimeAsync(3_599_999);
        expect(addressesOf(await keeper.open())).toEqual(['/', '/oud/']);
        await vi.advanceTimersByTimeAsync(0);
        ask.mockResolvedValue(bookOf('/', '/later/'));
        await vi.advanceTimersByTimeAsync(3_600_000);
        expect(addressesOf(await keeper.open())).toEqual(['/', '/later/']);
        expect(ask).toHaveBeenCalledTimes(3);
    });

    it('is not there without an answer at a start, and asks again later', async () => {
        ask.mockRejectedValueOnce(new Error('No answer'));
        const keeper = keepAddressBook(ask);
        expect(await keeper.open()).toBeNull();
        expect(await keeper.open()).toBeNull();
        expect(ask).toHaveBeenCalledTimes(1);
        ask.mockResolvedValue(bookOf('/'));
        await vi.advanceTimersByTimeAsync(1000);
        expect(addressesOf(await keeper.open())).toEqual(['/']);
    });

    it('is given as it is to who cannot wait', async () => {
        ask.mockResolvedValue(bookOf('/'));
        const keeper = keepAddressBook(ask);
        expect(keeper.read()).toBeNull();
        await vi.advanceTimersByTimeAsync(0);
        const book = keeper.read();
        expect(addressesOf(book)).toEqual(['/']);
        expect(book?.removed.has('/voorbij/')).toBe(true);
        expect(book?.temporary.has('/actie/')).toBe(true);
        expect(ask).toHaveBeenCalledTimes(1);
    });

    it('is good without the two newest lists, as an older site gives it', async () => {
        ask.mockResolvedValue({ live: ['/'], redirects: [] });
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
        expect(logger.error).toHaveBeenCalledTimes(1);
    });
});
