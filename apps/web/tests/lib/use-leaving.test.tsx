import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    LONGEST_LEAVING_MS,
    noteLeaving,
    watchLeaving,
} from '~/lib/page-leaving';
import { useLeaving } from '~/lib/use-leaving';

beforeEach(() => {
    vi.useFakeTimers();
    watchLeaving();
});

afterEach(() => {
    window.dispatchEvent(new Event('pageshow'));
    vi.useRealTimers();
});

const isLeaving = () => renderHook(() => useLeaving()).result.current;

it('knows that the browser goes to another page', () => {
    expect(isLeaving()).toBe(false);
    window.dispatchEvent(new Event('beforeunload'));
    expect(isLeaving()).toBe(true);
});

it('knows it in a browser that does not tell it', () => {
    noteLeaving();
    expect(isLeaving()).toBe(true);
});

it('stays after a page that came back', () => {
    noteLeaving();
    window.dispatchEvent(new Event('pageshow'));
    expect(isLeaving()).toBe(false);
});

it('stays when no other page came', () => {
    noteLeaving();
    const { result } = renderHook(() => useLeaving());
    act(() => {
        vi.advanceTimersByTime(LONGEST_LEAVING_MS);
    });
    expect(result.current).toBe(false);
    expect(isLeaving()).toBe(false);
});
