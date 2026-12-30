import { answered } from '@minomarkt/web/tests/answered';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Activity, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionWatch } from '~/features/account/frame/session-watch';
import { UNTIL_BROWSER_CLOSES, writeCookie } from '~/features/consent/choice';
import { visitorQuery } from '~/features/menu/visitor-query';
import { createQueryClient } from '~/lib/query/query-client';

const {
    askToReload,
    askVisitor,
    nameVisitor,
    replaceAddress,
    replaceMessages,
} = vi.hoisted(() => ({
    askToReload: vi.fn<(text: string, keepTyped: () => boolean) => void>(),
    askVisitor: vi.fn(),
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
vi.mock('~/features/menu/ask-visitor', () => ({ askVisitor }));
vi.mock('~/lib/i18n/open-address', () => ({ replaceAddress }));

const SAME = { allergens: null, customerId: 'cus_1', savedDishIds: null };
const GUEST = { ...SAME, customerId: null };
const TEXT = 'Je was intussen uitgelogd.';
const OTHER = 'Je bent intussen met een ander account ingelogd.';
const SIGN_IN = { address: '/account/?terug=checkout', text: 'Inloggen' };
const reload = vi.fn();

function signIn(mark: string | null): void {
    writeCookie(
        'mino_signed_in',
        mark ?? '',
        mark === null ? -1 : UNTIL_BROWSER_CLOSES,
    );
}

async function show(
    content: ReactNode = null,
    signIn?: typeof SIGN_IN,
): Promise<ReturnType<typeof render>> {
    const view = render(
        <WithQuery>
            <SessionWatch
                customerId="cus_1"
                mark="first"
                signIn={signIn}
                text={TEXT}
                visit="visit-1"
            />
            {content}
        </WithQuery>,
    );
    await answered();
    return view;
}

async function happens(name: string): Promise<void> {
    act(() => {
        window.dispatchEvent(new Event(name));
    });
    await answered();
}

beforeEach(() => {
    signIn('first');
    askVisitor.mockResolvedValue(SAME);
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
        expect(askVisitor).toHaveBeenCalledOnce();
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('says for whom it was made, also when the session has ended', async () => {
        askVisitor.mockResolvedValue(GUEST);
        const { rerender, unmount } = await show();
        expect(nameVisitor.mock.calls).toEqual([['cus_1']]);
        rerender(
            <WithQuery>
                <SessionWatch
                    customerId="cus_2"
                    mark="first"
                    text={TEXT}
                    visit="visit-1"
                />
            </WithQuery>,
        );
        expect(nameVisitor).toHaveBeenLastCalledWith('cus_2');
        unmount();
        expect(nameVisitor).toHaveBeenLastCalledWith(null);
    });

    it('only rechecks a restored page after the initial load', async () => {
        await show();
        await happens('pageshow');
        expect(askVisitor).toHaveBeenCalledOnce();
        act(() => {
            window.dispatchEvent(
                Object.assign(new Event('pageshow'), { persisted: true }),
            );
        });
        await answered();
        expect(askVisitor).toHaveBeenCalledTimes(2);
    });

    it.each(['focus', 'popstate'])('closes at %s', async (name) => {
        await show();
        askVisitor.mockResolvedValue(GUEST);
        await happens(name);
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
    });

    it('leads to signing in when it has an address for that', async () => {
        askVisitor.mockResolvedValue(GUEST);
        await show(null, SIGN_IN);
        expect(document.documentElement.hidden).toBe(true);
        expect(replaceAddress).toHaveBeenCalledExactlyOnceWith(SIGN_IN.address);
        expect(reload).not.toHaveBeenCalled();
    });

    it('stays without a connection', async () => {
        askVisitor.mockRejectedValue(new TypeError('Failed to fetch'));
        await show();
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('ignores an answer that comes after it was left', async () => {
        const answer = Promise.withResolvers<typeof GUEST>();
        askVisitor.mockReturnValue(answer.promise);
        const { unmount } = await show();
        unmount();
        await act(async () => {
            answer.resolve(GUEST);
            await answer.promise;
        });
        expect(reload).not.toHaveBeenCalled();
    });

    it('closes for another customer, not only for a guest', async () => {
        askVisitor.mockResolvedValue({ ...SAME, customerId: 'cus_2' });
        await show();
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
    });
});

describe('a page whose header already knows who it is', () => {
    async function open(customerId: string) {
        const client = createQueryClient();
        askVisitor.mockResolvedValue({ ...SAME, customerId });
        await act(async () => client.query(visitorQuery));
        askVisitor.mockClear();
        const pageWith = (mode: 'hidden' | 'visible') => (
            <WithQuery client={client}>
                <Activity mode={mode}>
                    <SessionWatch
                        customerId="cus_1"
                        mark="first"
                        text={TEXT}
                        visit="visit-1"
                    />
                </Activity>
            </WithQuery>
        );
        const { rerender, unmount } = render(pageWith('visible'));
        await answered();
        return { pageWith, rerender, unmount };
    }

    it('asks nothing itself', async () => {
        await open('cus_1');
        expect(askVisitor).not.toHaveBeenCalled();
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('asks before it closes for another customer', async () => {
        await open('cus_2');
        expect(askVisitor).toHaveBeenCalledOnce();
        expect(reload).toHaveBeenCalledOnce();
    });

    it('asks when somebody signed in after the page was made', async () => {
        signIn('second');
        await open('cus_1');
        expect(askVisitor).toHaveBeenCalledOnce();
        expect(document.documentElement.hidden).toBe(false);
    });

    it('asks again when a left page comes back', async () => {
        const { pageWith, rerender } = await open('cus_1');
        rerender(pageWith('hidden'));
        await answered();
        expect(askVisitor).not.toHaveBeenCalled();
        rerender(pageWith('visible'));
        await answered();
        expect(askVisitor).toHaveBeenCalledOnce();
    });

    it('asks when the kept answer of a left page is opened anew', async () => {
        const { pageWith, rerender } = await open('cus_1');
        rerender(<p>Elders</p>);
        rerender(pageWith('visible'));
        await answered();
        expect(askVisitor).toHaveBeenCalledOnce();
    });
});

describe('a page of the session before', () => {
    const waiting = () => Promise.withResolvers<typeof SAME>().promise;

    it.each([['second'], [null]])(
        'is hidden before the answer when the session is %s',
        async (mark) => {
            askVisitor.mockImplementation(waiting);
            await show();
            expect(document.documentElement.hidden).toBe(false);
            signIn(mark);
            act(() => {
                window.dispatchEvent(new Event('focus'));
            });
            expect(document.documentElement.hidden).toBe(true);
        },
    );

    it('is hidden and closed although an older question still waits', async () => {
        askVisitor.mockImplementation(waiting);
        await show();
        signIn(null);
        await happens('focus');
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
    });

    it('is hidden at once when it opens again', async () => {
        askVisitor.mockImplementation(waiting);
        signIn('second');
        await show();
        expect(document.documentElement.hidden).toBe(true);
    });

    it('comes back when it is the same customer with a new password', async () => {
        await show();
        signIn('second');
        await happens('focus');
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('is closed when nobody can say whose session it is', async () => {
        await show();
        signIn('second');
        askVisitor.mockRejectedValue(new Error('The site got status 503.'));
        await happens('focus');
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
    });

    it('is kept hidden by a browser that keeps the page', async () => {
        await show();
        act(() => {
            window.dispatchEvent(
                Object.assign(new Event('pagehide'), { persisted: true }),
            );
        });
        expect(document.documentElement.hidden).toBe(true);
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
        askVisitor.mockResolvedValue(GUEST);
        await happens('focus');
        expect(askToReload).toHaveBeenCalledExactlyOnceWith(
            TEXT,
            expect.any(Function),
        );
        expect(document.documentElement.hidden).toBe(false);
        expect(reload).not.toHaveBeenCalled();
    });

    it('says it when somebody else signed in, not that nobody is', async () => {
        render(
            <WithQuery>
                <SessionWatch
                    customerId="cus_1"
                    mark="first"
                    otherText={OTHER}
                    text={TEXT}
                    visit="visit-1"
                />
                {form}
            </WithQuery>,
        );
        await answered();
        fireEvent.input(screen.getByRole('checkbox'));
        askVisitor.mockResolvedValue({ ...SAME, customerId: 'cus_2' });
        await happens('focus');
        expect(askToReload).toHaveBeenCalledExactlyOnceWith(
            OTHER,
            expect.any(Function),
        );
    });

    it('knows that a form without a draft loses what was changed', async () => {
        await show(form);
        fireEvent.input(screen.getByRole('checkbox'));
        askVisitor.mockResolvedValue(GUEST);
        await happens('focus');
        expect(askToReload.mock.calls[0]?.[1]()).toBe(false);
    });

    it('gives the checkout a link to sign in', async () => {
        await show(form, SIGN_IN);
        fireEvent.input(screen.getByRole('checkbox'));
        askVisitor.mockResolvedValue(GUEST);
        await happens('focus');
        expect(replaceMessages).toHaveBeenCalledExactlyOnceWith('session', [
            { kind: 'error', link: SIGN_IN, text: TEXT },
        ]);
        expect(replaceAddress).not.toHaveBeenCalled();
    });

    it('keeps the card fields, which it cannot look into', async () => {
        askVisitor.mockResolvedValue(GUEST);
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
        askVisitor.mockResolvedValue(GUEST);
        await happens('focus');
        expect(reload).toHaveBeenCalledOnce();
    });
});
