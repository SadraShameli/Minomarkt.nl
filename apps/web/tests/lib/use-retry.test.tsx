import { act, renderHook } from '@testing-library/react';
import {
    afterEach,
    beforeEach,
    expect,
    it,
    type MockInstance,
    vi,
} from 'vitest';

import { useRetry } from '~/lib/use-retry';

const retry = vi.fn();
let isOnline: MockInstance<() => boolean>;

function comeOnline(): void {
    isOnline.mockReturnValue(true);
    act(() => {
        window.dispatchEvent(new Event('online'));
    });
}

beforeEach(() => {
    isOnline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
});

afterEach(() => {
    vi.restoreAllMocks();
    retry.mockReset();
});

it('tries at once with a connection', () => {
    isOnline.mockReturnValue(true);
    const { result } = renderHook(() => useRetry(retry));
    act(() => result.current.tryAgain());
    expect(retry).toHaveBeenCalledOnce();
    expect(result.current.isWaiting).toBe(false);
});

it('waits for the connection, and then tries once by itself', () => {
    const { result } = renderHook(() => useRetry(retry));
    act(() => result.current.tryAgain());
    act(() => result.current.tryAgain());
    expect(result.current.isWaiting).toBe(true);
    expect(retry).not.toHaveBeenCalled();
    comeOnline();
    comeOnline();
    expect(result.current.isWaiting).toBe(false);
    expect(retry).toHaveBeenCalledOnce();
});

it('does nothing by itself before somebody asked for it', () => {
    renderHook(() => useRetry(retry));
    comeOnline();
    expect(retry).not.toHaveBeenCalled();
});

it('forgets it when the page is left', () => {
    const { result, unmount } = renderHook(() => useRetry(retry));
    act(() => result.current.tryAgain());
    unmount();
    comeOnline();
    expect(retry).not.toHaveBeenCalled();
});
