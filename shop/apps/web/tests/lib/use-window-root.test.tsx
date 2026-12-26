import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWindowRoot } from '~/lib/use-window-root';

const ACCEPTED = { isCanceled: false };
const REFUSED = { isCanceled: true };

function isAtWindow(): boolean {
    return window.history.state?.minoWindow === true;
}

beforeEach(() => {
    window.history.pushState({}, '', '/menu/');
});

describe('useWindowRoot', () => {
    it('adds a step when the window opens and takes it away', async () => {
        const { result } = renderHook(() => useWindowRoot({}));
        expect(isAtWindow()).toBe(false);
        act(() => result.current.onOpenChange(true, ACCEPTED));
        expect(isAtWindow()).toBe(true);
        act(() => result.current.onOpenChange(false, ACCEPTED));
        await waitFor(() => expect(isAtWindow()).toBe(false));
    });

    it('closes the window with the back button', async () => {
        const close = vi.fn();
        const actionsRef = { current: { close, unmount: vi.fn() } };
        const { unmount } = renderHook(() =>
            useWindowRoot({ actionsRef, open: true }),
        );
        act(() => window.history.back());
        await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
        unmount();
    });

    it('keeps the step when the page refuses to close', () => {
        const onOpenChange = vi.fn();
        const { result, unmount } = renderHook(() =>
            useWindowRoot({ defaultOpen: true, onOpenChange }),
        );
        act(() => result.current.onOpenChange(false, REFUSED));
        expect(onOpenChange).toHaveBeenCalledWith(false, REFUSED);
        expect(isAtWindow()).toBe(true);
        unmount();
    });
});
