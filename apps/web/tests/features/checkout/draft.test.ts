import { ProblemCode } from '@minomarkt/shared/problems';
import { WayToPay } from '@minomarkt/shared/values/order';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CartAnswer } from '~/features/cart/cart-answer';
import {
    DetailsSaver,
    forgetDraft,
    newestDetails,
    readDraft,
} from '~/features/checkout/draft';

import { EXAMPLE_CART as CART } from './example-cart';

const REST_MS = 500;
const TIME = { day: '2027-01-13', end: '18:15', start: '18:00' };
const KEPT = { cart: CART, keptUntil: 1 };
const SAVED: CartAnswer = { kept: KEPT, problem: null };
const BUSY = { code: ProblemCode.Busy, values: {} } as const;
const NO_ANSWER: CartAnswer = { kept: undefined, problem: BUSY };

const kept = new Map<string, string>();
const save = vi.fn<ConstructorParameters<typeof DetailsSaver>[0]['save']>();
const onSaved = vi.fn();

function openPage(owner: string | null = 'cus_1'): DetailsSaver {
    return new DetailsSaver({ onSaved, owner, save });
}

function afterReload(server = CART) {
    return newestDetails(server, readDraft('cus_1'));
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
    save.mockReset().mockResolvedValue(SAVED);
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
        expect(afterReload().phone).toBe('0200001234');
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
        expect(readDraft('cus_1')).toEqual({});
        expect(afterReload({ ...CART, note: 'Zonder ui' }).note).toBe(
            'Zonder ui',
        );
    });

    it('after a refusal or no answer', async () => {
        save.mockResolvedValue({
            kept: undefined,
            problem: { code: ProblemCode.NotAllowed, values: {} },
        });
        const page = openPage();
        page.type({ firstName: 'Noortje' });
        await page.saveNow();
        expect(afterReload().firstName).toBe('Noortje');
    });

    it('and the next page still sends what was left', async () => {
        openPage().type({ firstName: 'Noortje' });
        await openPage().saveNow();
        const key: unknown = expect.any(String);
        expect(save).toHaveBeenCalledWith({
            details: { firstName: 'Noortje' },
            key,
            owner: 'cus_1',
        });
    });
});

describe('what somebody typed', () => {
    it('is not shown to or saved for the next customer', async () => {
        openPage().type({ firstName: 'Noortje' });
        expect(readDraft('cus_2')).toEqual({});
        expect(readDraft(null)).toEqual({});
        await openPage('cus_2').saveNow();
        expect(save).not.toHaveBeenCalled();
        expect(readDraft('cus_1')).toEqual({ firstName: 'Noortje' });
    });

    it('stays for a guest who signs in', () => {
        openPage(null).type({ firstName: 'Noortje' });
        expect(readDraft('cus_1')).toEqual({ firstName: 'Noortje' });
    });

    it('from before the owner was kept is that of a guest', () => {
        kept.set('mino-checkout-draft', '{"note":"Zonder ui"}');
        expect(readDraft('cus_1')).toEqual({ note: 'Zonder ui' });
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
        expect(onSaved).toHaveBeenCalledWith(KEPT);
    });

    it('keeps what was typed while the same field was saved', async () => {
        const answer = Promise.withResolvers<CartAnswer>();
        save.mockReturnValueOnce(answer.promise);
        const page = openPage();
        page.type({ note: 'Zonder ui' });
        const saving = page.saveNow();
        page.type({ note: 'Zonder ui en tomaat' });
        answer.resolve(SAVED);
        await saving;
        expect(save).toHaveBeenCalledTimes(2);
        expect(save.mock.calls[1]?.[0].details).toEqual({
            note: 'Zonder ui en tomaat',
        });
        expect(readDraft('cus_1')).toEqual({});
    });

    it('asks again with the same key when no answer came', async () => {
        save.mockResolvedValueOnce(NO_ANSWER).mockRejectedValueOnce(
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
        save.mockResolvedValue(NO_ANSWER);
        const page = openPage();
        page.type({ note: 'Oud' });
        const saving = page.saveNow();
        await vi.runAllTimersAsync();
        expect(await saving).toEqual(BUSY);
        save.mockReset().mockResolvedValue(SAVED);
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
        expect(readDraft('cus_1')).toEqual({ note });
    });

    it('is empty after the order', () => {
        openPage().type({ firstName: 'Noortje' });
        forgetDraft();
        expect(kept.size).toBe(0);
    });
});

describe('from the press on the order button', () => {
    it('keeps and sends nothing that comes later', async () => {
        const page = openPage();
        page.choose({ note: 'Zonder ui' });
        await page.saveNow();
        page.close();
        save.mockClear();
        page.choose({ note: 'Te laat' });
        await vi.advanceTimersByTimeAsync(REST_MS);
        expect(await page.saveNow()).toBeNull();
        expect(save).not.toHaveBeenCalled();
        expect(readDraft('cus_1')).toEqual({});
    });

    it('works again after a refusal', async () => {
        const page = openPage();
        page.close();
        page.reopen();
        page.type({ note: 'Zonder ui' });
        await page.saveNow();
        expect(save).toHaveBeenCalledOnce();
    });
});
