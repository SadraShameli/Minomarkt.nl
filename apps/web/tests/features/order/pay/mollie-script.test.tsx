import { Locale } from '@minomarkt/shared/values/locale';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CardFieldChange } from '~/features/order/pay/mollie-script';

const SETTINGS = { profileId: 'pfl_example', testMode: true };

type Listener = (change: { error?: string; touched?: boolean }) => void;

const listeners = new Map<string, Listener>();
const createToken = vi.fn();
const mount = vi.fn<(type: string, place: HTMLElement) => void>();
const unmount = vi.fn<(type: string) => void>();
const createComponent = vi.fn((type: string, _options: object) => {
    let isMounted = false;
    return {
        addEventListener: (_event: string, listener: Listener) => {
            if (!isMounted) {
                throw new Error('Did you forget to call component.mount?');
            }
            expect(listeners.has(type)).toBe(false);
            listeners.set(type, listener);
        },
        mount: (place: HTMLElement) => {
            isMounted = true;
            mount(type, place);
        },
        unmount: () => {
            isMounted = false;
            unmount(type);
        },
    };
});
const makeMollie = vi.fn(() => ({ createComponent, createToken }));

const PLACES = {
    cardHolder: document.createElement('div'),
    cardNumber: document.createElement('div'),
    expiryDate: document.createElement('div'),
    verificationCode: document.createElement('div'),
};

let scripts: HTMLScriptElement[] = [];

async function open(locale: Locale = Locale.Dutch) {
    const { openCardForm } = await import('~/features/order/pay/mollie-script');
    return openCardForm(SETTINGS, locale);
}

async function openLoaded() {
    const form = open();
    await vi.waitFor(() => expect(scripts).toHaveLength(1));
    Object.assign(window, { Mollie: makeMollie });
    scripts[0]?.dispatchEvent(new Event('load'));
    return form;
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    listeners.clear();
    scripts = [];
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
        scripts.push(
            ...nodes.filter((node) => node instanceof HTMLScriptElement),
        );
    });
});

afterEach(() => {
    delete window.Mollie;
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the script of Mollie', () => {
    it('loads nothing before it is asked', async () => {
        await import('~/features/order/pay/mollie-script');
        expect(scripts).toEqual([]);
    });

    it('loads once from Mollie, with our profile and mode', async () => {
        const first = await openLoaded();
        expect(await open()).toBe(first);
        expect(scripts.map(({ src }) => src)).toEqual([
            'https://js.mollie.com/v1/mollie.js',
        ]);
        expect(makeMollie).toHaveBeenCalledExactlyOnceWith('pfl_example', {
            locale: 'nl_NL',
            testmode: true,
        });
        expect(createComponent.mock.calls.map(([type]) => type)).toEqual([
            'cardHolder',
            'cardNumber',
            'expiryDate',
            'verificationCode',
        ]);
    });

    it('makes a form of its own for another language', async () => {
        const dutch = await openLoaded();
        expect(await open(Locale.Polish)).not.toBe(dutch);
        expect(makeMollie).toHaveBeenLastCalledWith('pfl_example', {
            locale: 'pl_PL',
            testmode: true,
        });
        expect(await open()).not.toBe(dutch);
        expect(makeMollie).toHaveBeenCalledTimes(3);
    });

    it('fails when it cannot load, and tries again when asked', async () => {
        const failed = open();
        await vi.waitFor(() => expect(scripts).toHaveLength(1));
        scripts[0]?.dispatchEvent(new Event('error'));
        await expect(failed).rejects.toThrow();
        void open().catch(() => undefined);
        await vi.waitFor(() => expect(scripts).toHaveLength(2));
    });

    it('fails when it gives nothing', async () => {
        const failed = open();
        await vi.waitFor(() => expect(scripts).toHaveLength(1));
        scripts[0]?.dispatchEvent(new Event('load'));
        await expect(failed).rejects.toThrow();
    });

    it('waits no longer than 10 seconds', async () => {
        const { openCardForm } =
            await import('~/features/order/pay/mollie-script');
        vi.useFakeTimers();
        const failed = expect(
            openCardForm(SETTINGS, Locale.Dutch),
        ).rejects.toThrow();
        await vi.advanceTimersByTimeAsync(10_000);
        await failed;
    });
});

describe('the card form', () => {
    it('sends changes only to the current mount after a return', async () => {
        const form = await openLoaded();
        const first = vi.fn();
        const next = vi.fn();
        const leave = form.mount(PLACES, first);
        leave();
        const again = (await open()).mount(PLACES, next);
        listeners.get('cardNumber')?.({ error: 'Onjuist', touched: true });
        expect(first).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledExactlyOnceWith({
            field: 'cardNumber',
            fault: 'Onjuist',
            isTouched: true,
        });
        again();
        expect(unmount).toHaveBeenCalledTimes(8);
    });

    it('removes partial fields and drops a broken form', async () => {
        const form = await openLoaded();
        mount.mockImplementationOnce(() => undefined);
        mount.mockImplementationOnce(() => {
            throw new Error('Unable to mount');
        });
        expect(() => form.mount(PLACES, vi.fn())).toThrow('Unable to mount');
        expect(unmount).toHaveBeenCalledExactlyOnceWith('cardHolder');
        const next = await open();
        expect(next).not.toBe(form);
        const leave = next.mount(PLACES, vi.fn());
        leave();
    });

    it('puts every field in its place and takes it out', async () => {
        const form = await openLoaded();
        const leave = form.mount(PLACES, vi.fn());
        expect(mount.mock.calls).toEqual(Object.entries(PLACES));
        leave();
        expect(unmount).toHaveBeenCalledTimes(4);
    });

    it('tells a mistake and never what was typed', async () => {
        const form = await openLoaded();
        const changes: CardFieldChange[] = [];
        const leave = form.mount(PLACES, (change) => {
            changes.push(change);
        });
        listeners.get('cardNumber')?.({ error: 'Onjuist', touched: true });
        listeners.get('cardNumber')?.({ error: '', touched: true });
        leave();
        listeners.get('cardNumber')?.({ error: 'Te laat', touched: true });
        expect(changes).toEqual([
            { fault: 'Onjuist', field: 'cardNumber', isTouched: true },
            { fault: null, field: 'cardNumber', isTouched: true },
        ]);
    });

    it.each([
        [{ token: 'tkn_example' }, { fault: null, token: 'tkn_example' }],
        [
            { error: { message: 'Vul je naam in' } },
            { fault: 'Vul je naam in', token: null },
        ],
        [{}, { fault: null, token: null }],
    ])('answers %j', async (answer, expected) => {
        createToken.mockResolvedValue(answer);
        const form = await openLoaded();
        expect(await form.askToken()).toEqual(expected);
    });

    it('stops waiting for an unresponsive card frame', async () => {
        const form = await openLoaded();
        vi.useFakeTimers();
        const pending = Promise.withResolvers<{ token: string }>();
        createToken.mockReturnValueOnce(pending.promise);
        const result = expect(form.askToken()).rejects.toThrow(
            'Mollie did not answer the card form',
        );
        await vi.advanceTimersByTimeAsync(10_000);
        await result;
        pending.resolve({ token: 'tkn_late' });
    });

    it('never makes a field red', async () => {
        await openLoaded();
        const styles = JSON.stringify(createComponent.mock.calls[0]?.[1]);
        const colors = styles.match(/#[\da-f]{6}/g);
        expect(new Set(colors)).toEqual(new Set(['#351a15']));
    });
});
