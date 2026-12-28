import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { useSeenAgain } from '~/lib/use-seen-again';

const look = vi.fn<() => Promise<void>>();

async function happens(target: EventTarget, event: Event): Promise<void> {
    await act(async () => {
        target.dispatchEvent(event);
    });
}

function shownAgain(persisted: boolean): Event {
    return Object.assign(new Event('pageshow'), { persisted });
}

afterEach(() => {
    vi.restoreAllMocks();
    look.mockReset();
});

it('looks when the page is in view or has the focus again', async () => {
    look.mockResolvedValue();
    renderHook(() => useSeenAgain(look));
    expect(look).not.toHaveBeenCalled();
    await happens(document, new Event('visibilitychange'));
    await happens(window, new Event('focus'));
    expect(look).toHaveBeenCalledTimes(2);
});

it('looks at a page from the memory of the browser only', async () => {
    look.mockResolvedValue();
    renderHook(() => useSeenAgain(look));
    await happens(window, shownAgain(false));
    expect(look).not.toHaveBeenCalled();
    await happens(window, shownAgain(true));
    expect(look).toHaveBeenCalledOnce();
});

it('does not look while nobody sees the page', async () => {
    look.mockResolvedValue();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    renderHook(() => useSeenAgain(look));
    await happens(document, new Event('visibilitychange'));
    expect(look).not.toHaveBeenCalled();
});

it('looks once when two events come together', async () => {
    const looking: PromiseWithResolvers<void> = Promise.withResolvers();
    look.mockReturnValue(looking.promise);
    renderHook(() => useSeenAgain(look));
    await happens(document, new Event('visibilitychange'));
    await happens(window, new Event('focus'));
    expect(look).toHaveBeenCalledOnce();
    await act(async () => {
        looking.resolve();
        await looking.promise;
    });
    await happens(window, new Event('focus'));
    expect(look).toHaveBeenCalledTimes(2);
});

it('stops with its part of the page', async () => {
    renderHook(() => useSeenAgain(look)).unmount();
    await happens(window, new Event('focus'));
    expect(look).not.toHaveBeenCalled();
});
