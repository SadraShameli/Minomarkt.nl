import { isAtWindow } from '@minomarkt/web/tests/at-window';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LeaveQuestion } from '~/components/leave-question';
import { askBeforeLeaving, letGo } from '~/lib/leaving';

const PAGE = '/catering/';
const TITLE = 'Weet je zeker dat je weg wilt?';

async function show(isTyped = true) {
    const view = render(<LeaveQuestion isTyped={isTyped} />);
    await act(() => vi.dynamicImportSettled());
    return view;
}

async function ask(address = '/contact/') {
    const go = vi.fn();
    await act(async () => askBeforeLeaving(address, go));
    return go;
}

async function goBack(): Promise<void> {
    await act(async () => {
        window.history.back();
    });
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function closesAtOnce(): boolean {
    return window.dispatchEvent(
        new Event('beforeunload', { cancelable: true }),
    );
}

beforeEach(() => {
    window.history.pushState({ page: 'before' }, '', '/');
    window.history.pushState({ page: 'catering' }, '', PAGE);
});

afterEach(async () => {
    cleanup();
    await waitFor(() => expect(isAtWindow()).toBe(false));
    vi.restoreAllMocks();
});

describe('a link away from typed text', () => {
    it('waits for the answer, and goes on once', async () => {
        await show();
        const go = await ask();
        expect(go).not.toHaveBeenCalled();
        expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
        press('Toch weggaan');
        press('Toch weggaan');
        expect(go).toHaveBeenCalledOnce();
        expect(closesAtOnce()).toBe(true);
    });

    it('leaves the page as it is, and asks again the next time', async () => {
        await show();
        const go = await ask();
        press('Blijven');
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
        expect(go).not.toHaveBeenCalled();
        await ask();
        expect(screen.getByRole('alertdialog')).toBeDefined();
    });

    it('goes on at once to a place on the same page', async () => {
        await show();
        expect(await ask(`${PAGE}#vragen`)).toHaveBeenCalledOnce();
        expect(await ask(`${PAGE}?soort=feest`)).toHaveBeenCalledOnce();
    });

    it('goes on at once when nothing is typed, or the form is gone', async () => {
        const { unmount } = await show(false);
        expect(await ask()).toHaveBeenCalledOnce();
        unmount();
        const typed = await show();
        typed.unmount();
        expect(await ask()).toHaveBeenCalledOnce();
    });
});

describe('Back with typed text', () => {
    it('stays on the page, and asks again after staying', async () => {
        await show();
        await goBack();
        expect(window.location.pathname).toBe(PAGE);
        expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
        press('Blijven');
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
        await waitFor(() => expect(isAtWindow()).toBe(true));
        await goBack();
        expect(screen.getByRole('alertdialog')).toBeDefined();
    });

    it('goes to the page before after the answer', async () => {
        await show();
        await goBack();
        await act(async () => press('Toch weggaan'));
        await waitFor(() => expect(window.location.pathname).toBe('/'));
        expect(isAtWindow()).toBe(false);
    });

    it('closes the question when there is no page before', async () => {
        await show();
        await goBack();
        const go = vi
            .spyOn(window.history, 'go')
            .mockImplementation(() => undefined);
        press('Toch weggaan');
        expect(go).toHaveBeenCalledExactlyOnceWith(-2);
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
    });
});

describe('closing or reloading the page', () => {
    it('is asked by the browser only while something is typed', async () => {
        const { rerender } = await show(false);
        expect(closesAtOnce()).toBe(true);
        rerender(<LeaveQuestion isTyped />);
        await act(() => vi.dynamicImportSettled());
        expect(closesAtOnce()).toBe(false);
        rerender(<LeaveQuestion isTyped={false} />);
        expect(closesAtOnce()).toBe(true);
    });

    it('is not asked twice after another question', async () => {
        await show();
        letGo();
        expect(closesAtOnce()).toBe(true);
    });
});
