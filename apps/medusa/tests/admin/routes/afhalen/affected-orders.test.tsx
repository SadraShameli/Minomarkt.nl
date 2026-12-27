import type * as MedusaUi from '@medusajs/ui';
import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import {
    bodiesTo,
    type PretendFetch,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { matching } from '@minomarkt/medusa/tests/matching';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PickupSettings } from '@minomarkt/shared/settings/pickup';
import { OrderState, PickupTimeState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Days } from '~/admin/routes/afhalen/days/days';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

const { prompt, staff, toast } = vi.hoisted(() => ({
    prompt: vi.fn(),
    staff: { isOwner: true, isPending: false },
    toast: { info: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@medusajs/ui', async (importOriginal) => ({
    ...(await importOriginal<typeof MedusaUi>()),
    toast,
}));

vi.mock('~/admin/components/access/ask-question', () => ({
    askQuestion: prompt,
}));

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => staff,
}));

vi.mock('~/admin/lib/live', () => ({ useLive: vi.fn() }));

const today = dayOf(new Date());
const closedDay = addDays(today, 1);
const noor = { id: 'staff_noor', name: 'Noor' };
const onOpen = vi.fn();
const ask = vi.fn<PretendFetch>();
let isAway: boolean;
let isTold: boolean;
let refusals: { body: unknown; status: number }[];

const openDay = {
    closed: false,
    closes: '21:00',
    closing: null,
    day: today,
    opens: '12:00',
    times: [
        {
            end: '18:15',
            endsAt: momentOf(today, '18:15').toISOString(),
            places: { maximum: 5, taken: 2 },
            start: '18:00',
            startsAt: momentOf(today, '18:00').toISOString(),
            state: PickupTimeState.Free,
        },
    ],
};

const shutDay = {
    closed: true,
    closes: null,
    closing: { person: noor, reason: 'Vakantie' },
    day: closedDay,
    opens: null,
    times: [],
};

const affected = (number: number, state: OrderState) => ({
    isMoved: false,
    isTold,
    order: inventShort(number, [closedDay, '18:00', '18:15'], { state }),
});

function answer(address: string): unknown {
    if (address.endsWith('/notes')) {
        isTold = true;
        return assembleOrder(inventFacts());
    }
    if (address.endsWith('/pickup/days')) {
        return {
            days: [openDay, shutDay],
            planned: [
                {
                    closed: true,
                    closes: null,
                    day: closedDay,
                    opens: null,
                    person: noor,
                    reason: 'Vakantie',
                },
            ],
            settings: PickupSettings.parse({}),
        };
    }
    return {
        day: shutDay,
        toTell: [
            affected(1042, OrderState.Received),
            affected(1043, OrderState.WaitingForPayment),
        ],
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    isAway = false;
    isTold = false;
    refusals = [];
    staff.isOwner = true;
    prompt.mockResolvedValue(true);
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address) => {
        if (isAway && address.endsWith('/close')) {
            throw new TypeError('Failed to fetch');
        }
        const refusal = address.endsWith('/close') ? refusals.shift() : null;
        return refusal
            ? Response.json(refusal.body, { status: refusal.status })
            : Response.json(answer(address));
    });
});

describe('the days', () => {
    it('shows places, and who closed a day and why', async () => {
        showInDashboard(<Days onOpen={onOpen} />);
        expect(
            await screen.findByText('18:00–18:15 · board.placesFree 3 5'),
        ).toBeTruthy();
        expect(screen.getByText('Vakantie · days.by Noor')).toBeTruthy();
    });

    it('lists the orders with phone and only moves what can move', async () => {
        showInDashboard(<Days onOpen={onOpen} />);
        await screen.findByText('days.affected 2');
        expect(screen.getAllByText('+31612345678')).toHaveLength(2);
        const [move, ...others] = screen.getAllByRole('button', {
            name: 'move.confirm',
        });
        expect(others).toHaveLength(0);
        if (move) {
            fireEvent.click(move);
        }
        expect(onOpen).toHaveBeenCalledExactlyOnceWith({
            action: 'move',
            orderId: 'order_1042',
        });
    });

    it('writes a note when the customer was told', async () => {
        showInDashboard(<Days onOpen={onOpen} />);
        const [told] = await screen.findAllByRole('button', {
            name: 'actions.customerTold',
        });
        if (told) {
            fireEvent.click(told);
        }
        expect(await screen.findAllByText('days.isTold')).toHaveLength(2);
        expect(bodiesTo(ask, '/orders/order_1042/notes')).toEqual([
            { key: matching(expect.any(String)), text: 'days.toldNote' },
        ]);
    });

    it('gives staff no button of the owner', async () => {
        staff.isOwner = false;
        showInDashboard(<Days onOpen={onOpen} />);
        await screen.findByText('days.affected 2');
        for (const name of [
            'days.close',
            'days.closeOther',
            'days.reopen',
            'move.confirm',
        ]) {
            expect(screen.queryByRole('button', { name })).toBeNull();
        }
        expect(
            screen.getAllByRole('button', { name: 'actions.customerTold' }),
        ).toHaveLength(2);
    });

    it('shows the orders when the day was closed already', async () => {
        refusals = [
            {
                body: {
                    code: ProblemCode.AlreadyDone,
                    values: { at: null, person: 'Noor', state: null },
                },
                status: 409,
            },
        ];
        showInDashboard(<Days onOpen={onOpen} />);
        fireEvent.click(
            await screen.findByRole('button', { name: 'days.closeOther' }),
        );
        fireEvent.change(screen.getByLabelText('days.day'), {
            target: { value: closedDay },
        });
        fireEvent.click(screen.getByRole('button', { name: 'days.close' }));
        expect(await screen.findByText('days.alreadyClosed')).toBeTruthy();
        await waitFor(() =>
            expect(bodiesTo(ask, '/close')).toEqual([{ reason: '' }]),
        );
    });

    it('stays open and says that no answer came', async () => {
        isAway = true;
        showInDashboard(<Days onOpen={onOpen} />);
        fireEvent.click(
            await screen.findByRole('button', { name: 'days.closeOther' }),
        );
        fireEvent.change(screen.getByLabelText('days.day'), {
            target: { value: closedDay },
        });
        fireEvent.change(screen.getByLabelText('refund.reason'), {
            target: { value: 'Vakantie' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'days.close' }));
        expect(
            (await screen.findByText('problems.no_answer')).closest(
                '[role="alert"]',
            ),
        ).toBeTruthy();
        expect(screen.queryByText('problems.general')).toBeNull();
        expect(screen.getByLabelText('refund.reason')).toHaveProperty(
            'value',
            'Vakantie',
        );
        expect(toast.success).not.toHaveBeenCalled();
        expect(bodiesTo(ask, '/close')).toEqual([{ reason: 'Vakantie' }]);
    });

    it('says when the ordinary hours are closed as well', async () => {
        showInDashboard(<Days onOpen={onOpen} />);
        fireEvent.click(
            await screen.findByRole('button', { name: 'days.reopen' }),
        );
        await waitFor(() =>
            expect(toast.success).toHaveBeenCalledExactlyOnceWith(
                'days.wasReopenedClosed',
            ),
        );
    });
});
