import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
    type CardFilter,
    isSameFilter,
} from '~/features/menu/card/menu-filter-state';
import { useCalmChange } from '~/features/menu/card/use-calm-change';

const EMPTY: CardFilter = { foundIds: null, labels: [] };

function show(filter: CardFilter) {
    const area = { current: document.createElement('div') };
    return renderHook(
        ({ wanted }) => useCalmChange(wanted, area, isSameFilter),
        { initialProps: { wanted: filter } },
    );
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

it('is no change when the address holds the same filter', () => {
    const { rerender, result } = show(EMPTY);
    rerender({ wanted: { foundIds: null, labels: [] } });
    expect(result.current.isLeaving).toBe(false);
    expect(result.current.shown).toBe(EMPTY);
});

it('fades before another filter is shown', () => {
    const { rerender, result } = show(EMPTY);
    const wanted: CardFilter = { foundIds: ['kip'], labels: [] };
    rerender({ wanted });
    expect(result.current.isLeaving).toBe(true);
    act(() => {
        vi.advanceTimersByTime(200);
    });
    expect(result.current).toMatchObject({ isLeaving: false, shown: wanted });
});
