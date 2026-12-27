import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { useIsMobile } from '~/lib/use-mobile';

afterEach(() => {
    vi.unstubAllGlobals();
});

it('follows the width of the screen', () => {
    const query = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal('matchMedia', () => query);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
    act(() => {
        query.matches = false;
        query.dispatchEvent(new Event('change'));
    });
    expect(result.current).toBe(false);
});
