import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { toast } from '@medusajs/ui';
import { Role } from '@minomarkt/shared/values/people';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { askShop } from '~/admin/components/access/ask-shop';
import SessionWatch from '~/admin/widgets/session-watch';

const ask = vi.fn();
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

function boardQuestions(): number {
    return ask.mock.calls.filter(([address]) => address === BOARD).length;
}

it('says with every question whose page it is', async () => {
    await open();
    answerBoardWith(200, () => person('staff_1'));
    await askBoard();
    expect(ask).toHaveBeenLastCalledWith(
        BOARD,
        expect.objectContaining({ headers: { 'x-page-person': 'staff_1' } }),
    );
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
