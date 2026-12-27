import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionWatch } from '~/features/account/frame/session-watch';

const {
    askToReload,
    hasSessionEnded,
    nameVisitor,
    replaceAddress,
    replaceMessages,
} = vi.hoisted(() => ({
    askToReload: vi.fn<(text: string, keepTyped: () => boolean) => void>(),
    hasSessionEnded: vi.fn(),
    nameVisitor: vi.fn(),
    replaceAddress: vi.fn(),
    replaceMessages: vi.fn(),
}));

vi.mock('@minomarkt/observability/browser-reports', () => ({ nameVisitor }));

vi.mock('~/components/messages', () => ({
    askToReload,
    MessageSource: { Session: 'session' },
    MessageType: { Error: 'error' },
    replaceMessages,
}));
vi.mock('~/features/account/server/actions', () => ({ hasSessionEnded }));
vi.mock('~/lib/i18n/open-address', () => ({ replaceAddress }));

const TEXT = 'Je was intussen uitgelogd.';
const SIGN_IN = { address: '/account/?terug=checkout', text: 'Inloggen' };
const reload = vi.fn();

async function show(
    content: ReactNode = null,
    signIn?: typeof SIGN_IN,
): Promise<ReturnType<typeof render>> {
    const view = render(
        <>
            <SessionWatch customerId="cus_1" signIn={signIn} text={TEXT} />
            {content}
        </>,
    );
    await act(async () => undefined);
    return view;
}

async function happens(name: string): Promise<void> {
    await act(async () => {
        window.dispatchEvent(new Event(name));
    });
}

beforeEach(() => {
    hasSessionEnded.mockResolvedValue(false);
    vi.spyOn(window.location, 'reload').mockImplementation(reload);
});

afterEach(() => {
    document.documentElement.hidden = false;
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetAllMocks();
});

describe('a private page', () => {
    it('asks when it opens, and stays while the session counts', async () => {
        await show();
        expect(hasSessionEnded).toHaveBeenCalledExactlyOnceWith('cus_1');
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('names its customer in reports only while the session lasts', async () => {
        await show();
        expect(nameVisitor.mock.calls).toEqual([['cus_1']]);
        hasSessionEnded.mockResolvedValue(true);
        await happens('focus');
        expect(nameVisitor).toHaveBeenLastCalledWith(null);
    });

    it('names the next customer, and nobody once it is closed', async () => {
        const { rerender, unmount } = await show();
        rerender(<SessionWatch customerId="cus_2" text={TEXT} />);
        expect(nameVisitor).toHaveBeenLastCalledWith('cus_2');
        unmount();
        expect(nameVisitor).toHaveBeenLastCalledWith(null);
    });

    it.each(['focus', 'popstate'])('closes at %s', async (name) => {
        await show();
        hasSessionEnded.mockResolvedValue(true);
        await happens(name);
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
    });

    it('leads to signing in when it has an address for that', async () => {
        hasSessionEnded.mockResolvedValue(true);
        await show(null, SIGN_IN);
        expect(document.documentElement.hidden).toBe(true);
        expect(replaceAddress).toHaveBeenCalledExactlyOnceWith(SIGN_IN.address);
        expect(reload).not.toHaveBeenCalled();
    });

    it('stays without a connection', async () => {
        hasSessionEnded.mockRejectedValue(new TypeError('Failed to fetch'));
        await show();
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('is never covered by an answer that takes more than 5 seconds', async () => {
        vi.useFakeTimers();
        const answer = Promise.withResolvers<boolean>();
        hasSessionEnded.mockReturnValue(answer.promise);
        await show();
        await act(() => vi.advanceTimersByTimeAsync(5000));
        await act(async () => {
            answer.resolve(true);
            await answer.promise;
        });
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('ignores an answer that comes after it was left', async () => {
        const answer = Promise.withResolvers<boolean>();
        hasSessionEnded.mockReturnValue(answer.promise);
        const { unmount } = await show();
        unmount();
        await act(async () => {
            answer.resolve(true);
            await answer.promise;
        });
        expect(reload).not.toHaveBeenCalled();
    });
});

describe('a page with a changed form', () => {
    const form = (
        <form>
            <input aria-label="Nieuwsbrief" type="checkbox" />
        </form>
    );

    it('asks before it reloads', async () => {
        await show(form);
        fireEvent.input(screen.getByRole('checkbox'));
        hasSessionEnded.mockResolvedValue(true);
        await happens('focus');
        expect(askToReload).toHaveBeenCalledExactlyOnceWith(
            TEXT,
            expect.any(Function),
        );
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('knows that a form without a draft loses what was changed', async () => {
        await show(form);
        fireEvent.input(screen.getByRole('checkbox'));
        hasSessionEnded.mockResolvedValue(true);
        await happens('focus');
        expect(askToReload.mock.calls[0]?.[1]()).toBe(false);
    });

    it('gives the checkout a link to sign in', async () => {
        await show(form, SIGN_IN);
        fireEvent.input(screen.getByRole('checkbox'));
        hasSessionEnded.mockResolvedValue(true);
        await happens('focus');
        expect(replaceMessages).toHaveBeenCalledExactlyOnceWith('session', [
            { kind: 'error', link: SIGN_IN, text: TEXT },
        ]);
        expect(replaceAddress).not.toHaveBeenCalled();
    });

    it('keeps the card fields, which it cannot look into', async () => {
        hasSessionEnded.mockResolvedValue(true);
        await show(
            <form>
                <iframe title="Kaartnummer" />
            </form>,
            SIGN_IN,
        );
        expect(replaceMessages).toHaveBeenCalledOnce();
        expect(replaceAddress).not.toHaveBeenCalled();
    });

    it.each([
        ['a word in a search field', 'search'],
        ['a form that was not touched', null],
    ])('does not count %s', async (_name, type) => {
        await show(
            <form>
                <input aria-label="Veld" type={type ?? 'text'} />
            </form>,
        );
        if (type !== null) {
            fireEvent.input(screen.getByLabelText('Veld'));
        }
        hasSessionEnded.mockResolvedValue(true);
        await happens('focus');
        expect(reload).toHaveBeenCalledOnce();
    });
});
