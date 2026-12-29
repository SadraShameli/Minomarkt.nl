import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useLoadedAhead } from '~/lib/use-idle';

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

it('loads once when the browser is idle, also without the idle function', () => {
    const load = vi.fn(() => Promise.resolve());
    Reflect.deleteProperty(window, 'requestIdleCallback');
    const { rerender } = renderHook(() => {
        useLoadedAhead(load);
    });
    expect(load).not.toHaveBeenCalled();

    act(() => {
        vi.advanceTimersByTime(3000);
    });
    rerender();

    expect(load).toHaveBeenCalledOnce();
});

it('leaves a failed load to the press that needs it', async () => {
    const load = vi.fn(() => Promise.reject(new Error('away')));
    Reflect.deleteProperty(window, 'requestIdleCallback');
    renderHook(() => {
        useLoadedAhead(load);
    });

    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(load).toHaveBeenCalledOnce();
});
