import { toast } from '@medusajs/ui';
import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { Role } from '@minomarkt/shared/values/people';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { askShop } from '~/admin/components/access/ask-shop';
import SessionWatch from '~/admin/widgets/session-watch';

const ask =
    vi.fn<(address: string, request?: RequestInit) => Promise<Response>>();
const reload = vi.fn();

function person(id: string): Response {
    return Response.json({
        email: null,
        id,
        name: 'Sam Voorbeeld',
        role: Role.Staff,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    });
}

async function open(): Promise<void> {
    showInDashboard(
        <>
            <SessionWatch />
            <input aria-label="Notitie" />
            <div data-keeps-nothing>
                <input aria-label="Aanvinken" type="checkbox" />
            </div>
        </>,
    );
    await act(async () => undefined);
}

async function comeBack(name = 'focus'): Promise<void> {
    await act(async () => {
        window.dispatchEvent(new Event(name));
    });
}

beforeEach(() => {
    ask.mockImplementation(async () => person('staff_1'));
    vi.stubGlobal('fetch', ask);
    vi.spyOn(window.location, 'reload').mockImplementation(reload);
});

afterEach(() => {
    document.documentElement.hidden = false;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    ask.mockReset();
    reload.mockReset();
});

it('stays while the same person is signed in', async () => {
    await open();
    await comeBack();
    expect(ask).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
});

it.each([
    ['the session ended', () => new Response(null, { status: 401 })],
    ['somebody else signed in', () => person('staff_2')],
])('closes after Back when %s', async (_name, answer) => {
    await open();
    ask.mockImplementation(async () => answer());
    await comeBack('popstate');
    expect(document.documentElement.hidden).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
});

it('closes at once when the session had already ended', async () => {
    ask.mockImplementation(async () => new Response(null, { status: 401 }));
    await open();
    expect(document.documentElement.hidden).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
});

it.each([
    ['the shop is busy', async () => new Response(null, { status: 503 })],
    [
        'there is no connection',
        async () => {
            throw new TypeError('Failed to fetch');
        },
    ],
])('stays when %s', async (_name, answer) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await open();
    ask.mockImplementation(answer);
    await comeBack();
    expect(reload).not.toHaveBeenCalled();
});

it('asks first when a field was changed', async () => {
    const warn = vi.spyOn(toast, 'warning').mockReturnValue('session-ended');
    await open();
    fireEvent.input(screen.getByLabelText('Notitie'), {
        target: { value: 'Bel terug' },
    });
    ask.mockImplementation(async () => new Response(null, { status: 401 }));
    await comeBack();
    expect(warn).toHaveBeenCalledOnce();
    expect(document.documentElement.hidden).toBe(false);
    expect(reload).not.toHaveBeenCalled();
});

const BOARD = '/admin/shop/board';

function answerBoardWith(status: number, me: () => Response): void {
    ask.mockImplementation(async (address: string) =>
        address === BOARD ? new Response('{}', { status }) : me(),
    );
}

async function askBoard(): Promise<void> {
    await act(async () => {
        await askShop(BOARD);
    });
}

function lastName(): string | null {
    return new Headers(ask.mock.lastCall?.[1]?.headers).get('x-page-person');
}

function boardQuestions(): number {
    return ask.mock.calls.filter(([address]) => address === BOARD).length;
}

it('says with every question whose page it is', async () => {
    await open();
    answerBoardWith(200, () => person('staff_1'));
    await askBoard();
    expect(lastName()).toBe('staff_1');
});

it.each([
    ['an address', () => new URL('/admin/uploads', window.location.href)],
    [
        'a request',
        () => new Request(new URL('/admin/uploads', window.location.href)),
    ],
])('names the person in a question of Medusa with %s', async (_name, input) => {
    await open();
    ask.mockImplementation(async () => new Response('{}'));
    const body = new FormData();
    await window.fetch(input(), {
        body,
        headers: new Headers({ accept: 'application/json' }),
        method: 'POST',
    });
    const [, request] = ask.mock.lastCall ?? [];
    expect(request).toMatchObject({ body, method: 'POST' });
    expect([...new Headers(request?.headers).keys()]).toEqual([
        'accept',
        'x-page-person',
    ]);
});

it.each([
    'https://photos.example.test/admin/one.jpg',
    '/auth/user/emailpass',
    '/administration',
])('names nobody to %s', async (address) => {
    await open();
    ask.mockImplementation(async () => new Response('{}'));
    await window.fetch(address);
    expect(lastName()).toBeNull();
});

it('asks who is signed in without a name', async () => {
    await open();
    await comeBack();
    expect(lastName()).toBeNull();
});

it('lets somebody else sign in after signing out in the page', async () => {
    await open();
    ask.mockImplementation(async () => new Response('{}'));
    await window.fetch('/auth/session', { method: 'DELETE' });
    cleanup();
    await window.fetch('/auth/session', { method: 'POST' });
    await window.fetch('/admin/users/me');
    expect(lastName()).toBeNull();
    ask.mockImplementation(async () => person('staff_2'));
    await open();
    expect(reload).toHaveBeenCalledOnce();
});

it('lets the same person sign in again after the session ended', async () => {
    await open();
    ask.mockImplementation(async () => new Response(null, { status: 401 }));
    await comeBack();
    cleanup();
    ask.mockImplementation(async () => new Response('{}'));
    await window.fetch('/auth/session', { method: 'POST' });
    expect((await window.fetch('/admin/users/me')).ok).toBe(true);
});

it('names the person again after a new session in an open page', async () => {
    await open();
    await act(async () => {
        await window.fetch('/auth/session', { method: 'POST' });
    });
    await window.fetch('/admin/users/me');
    expect(lastName()).toBe('staff_1');
});

it.each([
    ['nobody', () => new Response(null, { status: 401 })],
    ['somebody else', () => person('staff_2')],
])(
    'closes a screen in view when a question finds %s signed in',
    async (_name, me) => {
        await open();
        fireEvent.click(screen.getByLabelText('Aanvinken'));
        answerBoardWith(401, me);
        await askBoard();
        expect(document.documentElement.hidden).toBe(true);
        expect(reload).toHaveBeenCalledOnce();
        await askBoard();
        expect(boardQuestions()).toBe(1);
    },
);

it('asks on when the same person is still signed in', async () => {
    await open();
    answerBoardWith(401, () => person('staff_1'));
    await askBoard();
    await askBoard();
    expect(reload).not.toHaveBeenCalled();
    expect(boardQuestions()).toBe(2);
});

it('stays the page of the first person in a new top bar', async () => {
    await open();
    cleanup();
    ask.mockImplementation(async () => person('staff_2'));
    await open();
    expect(document.documentElement.hidden).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
});
