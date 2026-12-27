import { beforeEach, expect, it, vi } from 'vitest';

import { goWithMessages } from '~/components/messages/pass-messages';
import { readPassed } from '~/components/messages/passed-message';

const { redirect, store } = vi.hoisted(() => ({
    redirect: vi.fn(),
    store: {
        get: vi.fn(),
        set: vi.fn<(cookie: { readonly value: string }) => void>(),
    },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));
vi.mock('next/navigation', () => ({ redirect }));

const SAVED = { kind: 'success', text: 'Opgeslagen.' } as const;

function written() {
    return readPassed(store.set.mock.calls[0]?.[0].value);
}

beforeEach(() => {
    vi.resetAllMocks();
});

it('takes a message to the next page', async () => {
    await goWithMessages('/account/', [SAVED]);
    expect(written()).toEqual([SAVED]);
    expect(redirect).toHaveBeenCalledExactlyOnceWith('/account/');
});

it('never repeats the message of the form before', async () => {
    store.get.mockReturnValue({
        value: JSON.stringify([{ kind: 'error', text: 'Klopt niet.' }]),
    });
    await goWithMessages('/account/', [SAVED]);
    expect(written()).toEqual([SAVED]);
});

it('keeps what signing in has to tell', async () => {
    store.get.mockReturnValue({ value: JSON.stringify(['Verzonnen zin.']) });
    await goWithMessages('/account/', [SAVED]);
    expect(written()).toEqual([
        { kind: 'info', text: 'Verzonnen zin.' },
        SAVED,
    ]);
});

it('writes nothing without a message', async () => {
    await goWithMessages('/account/', []);
    expect(store.set).not.toHaveBeenCalled();
});
