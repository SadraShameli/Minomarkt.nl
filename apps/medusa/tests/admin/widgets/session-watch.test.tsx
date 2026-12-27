import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { toast } from '@medusajs/ui';
import { Role } from '@minomarkt/shared/values/people';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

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
