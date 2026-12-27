import { beforeEach, expect, it, vi } from 'vitest';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';

const { store } = vi.hoisted(() => ({
    store: { set: vi.fn<(cookie: { readonly value: string }) => void>() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const SAVED = { kind: 'success', text: 'Opgeslagen.' } as const;

beforeEach(() => {
    vi.resetAllMocks();
});

it('takes a message to the next page', async () => {
    await passMessages([SAVED], PassedFor.NextPage);
    expect(store.set).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            maxAge: 5,
            name: 'mino_messages',
            value: JSON.stringify([SAVED]),
        }),
    );
});

it('writes nothing without a message', async () => {
    await passMessages([], PassedFor.NextVisit);
    expect(store.set).not.toHaveBeenCalled();
});
