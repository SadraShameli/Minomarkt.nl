import { isAtWindow } from '@minomarkt/web/tests/at-window';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LeaveQuestion } from '~/components/leave-question';
import { askBeforeAction, askBeforeLeaving, letGo } from '~/lib/leaving';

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

const navigation = Object.assign(new EventTarget(), {
    traverseTo: vi.fn(() => ({
        committed: Promise.resolve(),
        finished: Promise.resolve(),
    })),
});

async function goBack(path = '/', cancelable = true): Promise<boolean> {
    const event = Object.assign(new Event('navigate', { cancelable }), {
        destination: {
            key: 'before',
            url: new URL(path, window.location.href).href,
        },
        navigationType: 'traverse',
    });
    await act(async () => {
        navigation.dispatchEvent(event);
    });
    return !event.defaultPrevented;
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
    vi.stubGlobal('navigation', navigation);
    window.history.pushState({ page: 'catering' }, '', PAGE);
});

afterEach(async () => {
    cleanup();
    await waitFor(() => expect(isAtWindow()).toBe(false));
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe('a link away from typed text', () => {
    it('holds a click immediately while the dialog loads', async () => {
        render(<LeaveQuestion isTyped />);
        const go = vi.fn();
        act(() => askBeforeLeaving('/contact/', go));
        expect(go).not.toHaveBeenCalled();
        await act(() => vi.dynamicImportSettled());
        expect(await screen.findByRole('alertdialog')).toBeDefined();
        press('Blijven');
        expect(go).not.toHaveBeenCalled();
    });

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
        expect(await goBack()).toBe(false);
        expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
        press('Blijven');
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
        expect(navigation.traverseTo).not.toHaveBeenCalled();
        expect(await goBack()).toBe(false);
    });

    it('goes to the page before after the answer', async () => {
        await show();
        await goBack();
        await act(async () => press('Toch weggaan'));
        expect(navigation.traverseTo).toHaveBeenCalledExactlyOnceWith('before');
        expect(await goBack()).toBe(true);
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
    });

    it.each([
        ['closes a window on the same page', PAGE, true],
        ['cannot be stopped', '/', false],
    ])('goes on when it %s', async (_name, path, cancelable) => {
        await show();
        expect(await goBack(path, cancelable)).toBe(true);
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('asks once when two forms on the page are changed', async () => {
        await show();
        await show();
        expect(await goBack()).toBe(false);
        expect(screen.getAllByRole('alertdialog')).toHaveLength(1);
    });

    it('goes on when nothing is typed', async () => {
        await show(false);
        expect(await goBack()).toBe(true);
    });
});

it('a page that Next.js keeps hidden holds nothing back', async () => {
    const pageWith = (mode: 'hidden' | 'visible') => (
        <Activity mode={mode}>
            <LeaveQuestion isTyped />
        </Activity>
    );
    const { rerender } = render(pageWith('visible'));
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(false);

    rerender(pageWith('hidden'));
    expect(closesAtOnce()).toBe(true);
    expect(await ask()).toHaveBeenCalledOnce();
    expect(await goBack()).toBe(true);

    rerender(pageWith('visible'));
    expect(closesAtOnce()).toBe(false);
});

describe('a form that has its own search in the address', () => {
    it('is left as soon as that changes', async () => {
        render(<LeaveQuestion hasOwnSearch isTyped />);
        await act(() => vi.dynamicImportSettled());
        expect(await ask(`${PAGE}#boven`)).toHaveBeenCalledOnce();
        expect(await ask(`${PAGE}?nieuw=1`)).not.toHaveBeenCalled();
        expect(screen.getByRole('alertdialog', { name: TITLE })).toBeDefined();
    });
});

describe('a button that leads away after an answer of the shop', () => {
    it('goes on after the question, which closes at once', async () => {
        await show();
        const go = vi.fn();
        await act(async () => askBeforeAction(go));
        expect(go).not.toHaveBeenCalled();
        press('Toch weggaan');
        expect(go).toHaveBeenCalledOnce();
        expect(closesAtOnce()).toBe(true);
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
    });

    it('goes on at once when nothing is typed', () => {
        const go = vi.fn();
        askBeforeAction(go);
        expect(go).toHaveBeenCalledOnce();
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

    it('is not asked when an ended login hides the page', async () => {
        await show();
        document.documentElement.hidden = true;
        expect(closesAtOnce()).toBe(true);
        document.documentElement.hidden = false;
    });

    it('is not asked twice after another question', async () => {
        await show();
        letGo();
        expect(closesAtOnce()).toBe(true);
    });
});
