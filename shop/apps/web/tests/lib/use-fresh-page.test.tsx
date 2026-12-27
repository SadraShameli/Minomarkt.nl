import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { useFreshPage } from '~/lib/use-fresh-page';

const reload = vi.fn();

function comeBack(persisted: boolean): void {
    window.dispatchEvent(
        Object.assign(new Event('pageshow'), { persisted }),
    );
}

beforeEach(() => {
    vi.spyOn(window.location, 'reload').mockImplementation(reload);
});

afterEach(() => {
    vi.restoreAllMocks();
    reload.mockReset();
});

it('reads a page again that the browser had kept', () => {
    renderHook(() => useFreshPage());
    comeBack(true);
    expect(reload).toHaveBeenCalledOnce();
});

it('leaves a new page alone', () => {
    renderHook(() => useFreshPage());
    comeBack(false);
    expect(reload).not.toHaveBeenCalled();
});

it('stops with its part of the page', () => {
    renderHook(() => useFreshPage()).unmount();
    comeBack(true);
    expect(reload).not.toHaveBeenCalled();
});
