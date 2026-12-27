import { cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PRESSES_READY } from '~/components/frame/keep-presses';
import { PressesReady } from '~/components/frame/presses-ready';

const onReady = vi.fn();

beforeEach(() => {
    vi.useFakeTimers();
    document.addEventListener(PRESSES_READY, onReady);
});

afterEach(() => {
    cleanup();
    document.removeEventListener(PRESSES_READY, onReady);
    onReady.mockReset();
    vi.useRealTimers();
});

it('tells once, after every part of the page has started', () => {
    render(
        <StrictMode>
            <PressesReady />
        </StrictMode>,
    );
    expect(onReady).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(onReady).toHaveBeenCalledOnce();
});

it('stays silent when the page is left before that', () => {
    render(<PressesReady />).unmount();
    vi.runAllTimers();
    expect(onReady).not.toHaveBeenCalled();
});
