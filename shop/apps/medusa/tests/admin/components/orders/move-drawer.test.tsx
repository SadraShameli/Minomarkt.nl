import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderState, PickupTimeState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MoveDrawer } from '../../../../src/admin/components/orders/move-drawer.tsx';
import { assembleOrder } from '../../../../src/workflows/staff-orders/read/read-order.ts';
import { inventFacts } from '../../../workflows/staff-orders/invent-facts.ts';
import { showInDashboard } from './pretend-dashboard.tsx';

const { prompt } = vi.hoisted(() => ({ prompt: vi.fn() }));

vi.mock('@medusajs/ui', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@medusajs/ui')>()),
    usePrompt: () => prompt,
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const day = addDays(dayOf(new Date()), 1);
const onClose = vi.fn();
const ask = vi.fn();
let refusals: { body: unknown; status: number }[];

const time = (start: string, end: string, taken: number) => ({
    end,
    endsAt: momentOf(day, end).toISOString(),
    places: { maximum: 5, taken },
    start,
    startsAt: momentOf(day, start).toISOString(),
    state: taken < 5 ? PickupTimeState.Free : PickupTimeState.Full,
});

const question = (line: string, code: string) => ({
    body: {
        code: ProblemCode.NeedsConfirmation,
        values: {
            code,
            expiresAt: '2027-01-09T12:05:00.000Z',
            lines: [line],
            orders: null,
        },
    },
    status: 409,
});

function sent(): unknown[] {
    return ask.mock.calls
        .filter(([address]) => address.endsWith('/move'))
        .map(([, { body }]) => JSON.parse(body));
}

function show(): void {
    showInDashboard(
        <MoveDrawer
            onClose={onClose}
            order={{
                id: 'order_1',
                number: '1042',
                pickup: { day, end: '18:15', start: '18:00' },
                state: OrderState.Received,
            }}
        />,
    );
}

async function choose(name: RegExp): Promise<void> {
    fireEvent.click(await screen.findByRole('radio', { name }));
    fireEvent.click(screen.getByRole('button', { name: 'move.confirm' }));
}

beforeEach(() => {
    vi.resetAllMocks();
    refusals = [];
    prompt.mockResolvedValue(true);
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address: string) => {
        if (address.includes('/pickup/days/')) {
            return Response.json({
                day: {
                    closed: false,
                    closes: '21:00',
                    closing: null,
                    day,
                    opens: '12:00',
                    times: [
                        time('18:15', '18:30', 2),
                        time('18:30', '18:45', 5),
                    ],
                },
                toTell: [],
            });
        }
        const next = refusals.shift();
        return next
            ? Response.json(next.body, { status: next.status })
            : Response.json(assembleOrder(inventFacts()));
    });
});

describe('the window to move an order', () => {
    it('sends the new time with what the person saw', async () => {
        refusals = [question('Van 18:00 naar 18:15', 'code-one')];
        show();
        await choose(/^18:15–18:30/);
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
        expect(sent()).toEqual([
            {
                pickup: { day, end: '18:30', start: '18:15' },
                seenStart: momentOf(day, '18:00').toISOString(),
                seenState: 'received',
            },
            { confirmation: 'code-one' },
        ]);
        const days = ask.mock.calls.map(([address]) => address);
        expect(days).toContain(
            `/admin/shop/pickup/days/${day}?order=order_1`,
        );
    });

    it('asks a second time for a full time', async () => {
        refusals = [
            question('Van 18:00 naar 18:30', 'code-one'),
            question('Alle 5 plaatsen zijn bezet.', 'code-two'),
        ];
        show();
        await choose(/^18:30–18:45 · move\.full/);
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
        expect(prompt).toHaveBeenCalledTimes(2);
        expect(sent().at(-1)).toEqual({ confirmation: 'code-two' });
    });

    it('stays open with the reason when the time cannot be taken', async () => {
        refusals = [
            {
                body: {
                    code: ProblemCode.TimeNotOffered,
                    values: { day, end: '18:30', start: '18:15' },
                },
                status: 400,
            },
        ];
        show();
        await choose(/^18:15–18:30/);
        expect(
            await screen.findByText('problems.time_not_offered'),
        ).toBeTruthy();
        expect(screen.getByRole('radio', { name: /^18:15/ })).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();
    });
});
