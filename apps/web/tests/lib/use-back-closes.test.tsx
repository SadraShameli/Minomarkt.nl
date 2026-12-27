import { isAtWindow } from '@minomarkt/web/tests/at-window';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useBackCloses } from '~/lib/use-back-closes';

const PAGE = '/menu/';

function open(close: () => void = vi.fn()) {
    return renderHook(({ isOpen }) => useBackCloses(isOpen, close), {
        initialProps: { isOpen: true },
    });
}

function address(): string {
    return `${window.location.pathname}${window.location.search}`;
}

async function goBack(): Promise<void> {
    await act(async () => {
        window.history.back();
    });
}

function markPageBelow(): void {
    History.prototype.replaceState.call(
        window.history,
        { minoWindow: true, page: 'menu' },
        '',
        PAGE,
    );
}

afterEach(() => {
    vi.restoreAllMocks();
});

beforeEach(() => {
    window.history.pushState({ page: 'before' }, '', '/');
    window.history.pushState({ page: 'menu' }, '', PAGE);
});

describe('the back button', () => {
    it('closes the open window and keeps the page', async () => {
        const close = vi.fn();
        open(close);
        expect(isAtWindow()).toBe(true);
        await goBack();
        expect(close).toHaveBeenCalledTimes(1);
        expect(address()).toBe(PAGE);
        expect(isAtWindow()).toBe(false);
    });

    it('goes to the page before after the window closed itself', async () => {
        const close = vi.fn();
        const { rerender } = open(close);
        rerender({ isOpen: false });
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(address()).toBe(PAGE);
        await goBack();
        expect(address()).toBe('/');
        expect(close).not.toHaveBeenCalled();
    });

    it('closes the front window first', async () => {
        const closeBehind = vi.fn();
        const closeFront = vi.fn();
        open(closeBehind);
        open(closeFront);
        await goBack();
        expect(closeFront).toHaveBeenCalledTimes(1);
        expect(closeBehind).not.toHaveBeenCalled();
        await goBack();
        expect(closeBehind).toHaveBeenCalledTimes(1);
        expect(address()).toBe(PAGE);
    });
});

describe('a page that carries the mark of a window by mistake', () => {
    it('is not left as well when the window closes', async () => {
        const back = vi.spyOn(window.history, 'back');
        markPageBelow();
        const { rerender } = open();
        rerender({ isOpen: false });
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(back).toHaveBeenCalledOnce();
        expect(address()).toBe(PAGE);
    });

    it('is not left as well by the back button', async () => {
        const close = vi.fn();
        const back = vi.spyOn(window.history, 'back');
        markPageBelow();
        open(close);
        await act(async () => {
            window.history.go(-1);
        });
        expect(close).toHaveBeenCalledOnce();
        expect(back).not.toHaveBeenCalled();
        expect(address()).toBe(PAGE);
        expect(isAtWindow()).toBe(false);
    });

    it('never gets it from a state that is written again', () => {
        window.history.replaceState({ minoWindow: true }, '', PAGE);
        expect(isAtWindow()).toBe(false);
    });
});

it('leaves an empty step again after the forward button', async () => {
    const { rerender } = open();
    rerender({ isOpen: false });
    await waitFor(() => expect(isAtWindow()).toBe(false));
    const back = vi.spyOn(window.history, 'back');
    await act(async () => {
        window.history.forward();
    });
    await waitFor(() => expect(isAtWindow()).toBe(false));
    expect(back).toHaveBeenCalledOnce();
    expect(address()).toBe(PAGE);
});

describe('an address that changes in between', () => {
    it('stays after the window closed itself', async () => {
        const { rerender } = open();
        window.history.replaceState({}, '', `${PAGE}?soort=pizza`);
        rerender({ isOpen: false });
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(address()).toBe(`${PAGE}?soort=pizza`);
        await goBack();
        expect(address()).toBe('/');
    });

    it('stays after the back button', async () => {
        const close = vi.fn();
        open(close);
        window.history.replaceState({}, '', `${PAGE}?soort=pizza`);
        await goBack();
        expect(close).toHaveBeenCalledTimes(1);
        expect(address()).toBe(`${PAGE}?soort=pizza`);
    });

    it('takes the place of the window when it is a new page', async () => {
        const { rerender } = open();
        window.history.pushState({}, '', '/contact/');
        rerender({ isOpen: false });
        expect(address()).toBe('/contact/');
        expect(isAtWindow()).toBe(false);
        await goBack();
        expect(address()).toBe(PAGE);
        expect(isAtWindow()).toBe(false);
    });

    it('becomes a new page when the window was just closed', async () => {
        const { rerender } = open();
        rerender({ isOpen: false });
        window.history.pushState({}, '', '/contact/');
        await waitFor(() => expect(isAtWindow()).toBe(false));
        expect(address()).toBe('/contact/');
        await goBack();
        expect(address()).toBe(PAGE);
    });

    it('keeps the step when the same page is written again', async () => {
        const close = vi.fn();
        open(close);
        window.history.replaceState({ page: 'menu' }, '');
        expect(isAtWindow()).toBe(true);
        await goBack();
        expect(close).toHaveBeenCalledTimes(1);
        expect(address()).toBe(PAGE);
    });
});
