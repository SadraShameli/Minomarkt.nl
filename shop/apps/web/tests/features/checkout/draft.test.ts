import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { WayToPay } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    DetailsSaver,
    forgetDraft,
    newestDetails,
    readDraft,
} from '~/features/checkout/draft';

import { EXAMPLE_CART as CART } from './example-cart';

const REST_MS = 500;
const TIME = { day: '2027-01-13', end: '18:15', start: '18:00' };
const BUSY = { code: ProblemCode.Busy, values: {} };

const kept = new Map<string, string>();
const save = vi.fn();
const onSaved = vi.fn();

function openPage(): DetailsSaver {
    return new DetailsSaver({ onSaved, save });
}

function afterReload(server: CartView = CART) {
    return newestDetails(server, readDraft());
}

beforeEach(() => {
    vi.useFakeTimers();
    kept.clear();
    vi.stubGlobal('window', {
        sessionStorage: {
            getItem: (name: string) => kept.get(name) ?? null,
            removeItem: (name: string) => kept.delete(name),
            setItem: (name: string, value: string) => kept.set(name, value),
        },
    });
    save.mockReset().mockResolvedValue(CART);
    onSaved.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('a reload loses nothing', () => {
    it('while something is typed', () => {
        openPage().type({ firstName: 'Noortje' });
        expect(save).not.toHaveBeenCalled();
        expect(afterReload().firstName).toBe('Noortje');
        expect(afterReload().phone).toBe('0201234567');
    });

    it('within the half second after a choice', async () => {
        openPage().choose({ pickup: TIME });
        await vi.advanceTimersByTimeAsync(REST_MS - 1);
        expect(save).not.toHaveBeenCalled();
        expect(afterReload().pickup).toEqual(TIME);
    });

    it('while it is being saved', () => {
        save.mockReturnValue(new Promise(() => undefined));
        const page = openPage();
        page.type({ note: 'Zonder ui' });
        void page.saveNow();
        expect(save).toHaveBeenCalledOnce();
        expect(afterReload().note).toBe('Zonder ui');
    });

    it('after it was saved, because the server has it', async () => {
        const page = openPage();
        page.type({ note: 'Zonder ui' });
        await page.saveNow();
        expect(readDraft()).toEqual({});
        expect(afterReload({ ...CART, note: 'Zonder ui' }).note).toBe(
            'Zonder ui',
        );
    });

    it('after a refusal or no answer', async () => {
        save.mockResolvedValue({ code: ProblemCode.NotAllowed, values: {} });
        const page = openPage();
        page.type({ firstName: 'Noortje' });
        await page.saveNow();
        expect(afterReload().firstName).toBe('Noortje');
    });

    it('and the next page still sends what was left', async () => {
        openPage().type({ firstName: 'Noortje' });
        await openPage().saveNow();
        expect(save).toHaveBeenCalledWith({
            details: { firstName: 'Noortje' },
            key: expect.any(String),
        });
    });
});

describe('DetailsSaver', () => {
    it('sends quick choices once', async () => {
        const page = openPage();
        page.choose({ way: WayToPay.Online });
        await vi.advanceTimersByTimeAsync(REST_MS - 1);
        page.choose({ pickup: TIME });
        await vi.advanceTimersByTimeAsync(REST_MS);
        expect(save).toHaveBeenCalledOnce();
        expect(save.mock.calls[0]?.[0].details).toEqual({
            pickup: TIME,
            way: WayToPay.Online,
        });
        expect(onSaved).toHaveBeenCalledWith(CART);
    });

    it('keeps what was typed while the same field was saved', async () => {
        const answer = Promise.withResolvers<CartView>();
        save.mockReturnValueOnce(answer.promise);
        const page = openPage();
        page.type({ note: 'Zonder ui' });
        const saving = page.saveNow();
        page.type({ note: 'Zonder ui en tomaat' });
        answer.resolve(CART);
        await saving;
        expect(save).toHaveBeenCalledTimes(2);
        expect(save.mock.calls[1]?.[0].details).toEqual({
            note: 'Zonder ui en tomaat',
        });
        expect(readDraft()).toEqual({});
    });

    it('asks again with the same key when no answer came', async () => {
        save.mockResolvedValueOnce(BUSY).mockRejectedValueOnce(
            new Error('Offline'),
        );
        const page = openPage();
        page.type({ firstName: 'Noortje' });
        const saving = page.saveNow();
        await vi.runAllTimersAsync();
        expect(await saving).toBeNull();
        const keys = save.mock.calls.map(([sent]) => sent.key);
        expect(keys).toHaveLength(3);
        expect(new Set(keys).size).toBe(1);
    });

    it('first settles the old question before it sends newer text', async () => {
        save.mockResolvedValue(BUSY);
        const page = openPage();
        page.type({ note: 'Oud' });
        const saving = page.saveNow();
        await vi.runAllTimersAsync();
        expect(await saving).toEqual(BUSY);
        save.mockReset().mockResolvedValue(CART);
        page.type({ note: 'Nieuw' });
        await page.saveNow();
        expect(save.mock.calls.map(([sent]) => sent.details.note)).toEqual([
            'Oud',
            'Nieuw',
        ]);
    });

    it('keeps a text that is too long and saves the rest', async () => {
        const note = 'a'.repeat(1001);
        const page = openPage();
        page.type({ firstName: 'Noortje', note });
        await page.saveNow();
        expect(save.mock.calls[0]?.[0].details).toEqual({
            firstName: 'Noortje',
        });
        expect(readDraft()).toEqual({ note });
    });

    it('is empty after the order', () => {
        openPage().type({ firstName: 'Noortje' });
        forgetDraft();
        expect(kept.size).toBe(0);
    });
});
