import { ProblemCode } from '@minomarkt/shared/problems';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ChangeOrderPage from '../../../../src/admin/routes/bestelling-invoeren/[id]/page.tsx';
import { assembleOrder } from '../../../../src/workflows/staff-orders/read/read-order.ts';
import { inventFacts } from '../../../workflows/staff-orders/invent-facts.ts';
import { showInDashboard } from '../../components/orders/pretend-dashboard.tsx';

const { prompt, staff } = vi.hoisted(() => ({
    prompt: vi.fn(),
    staff: { isOwner: true, isPending: false },
}));

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));

vi.mock('../../../../src/admin/components/access/ask-question.tsx', () => ({
    askQuestion: prompt,
}));

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));

const ask = vi.fn();
const order = assembleOrder(inventFacts());

const preview = {
    differenceCents: 0,
    key: 'invented-key',
    lines: [],
    lostPackages: [],
    new: order.amounts,
    old: order.amounts,
    orderId: order.id,
    paidCents: order.paidCents,
    refunds: [],
    way: 'cash',
};

function bodiesTo(end: string): unknown[] {
    return ask.mock.calls
        .filter(([address]) => address.endsWith(end))
        .map(([, { body }]) => JSON.parse(body));
}

function show(): void {
    showInDashboard(
        <Routes>
            <Route
                element={<ChangeOrderPage />}
                path="/bestelling-invoeren/:id"
            />
        </Routes>,
        `/bestelling-invoeren/${order.id}`,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    staff.isOwner = true;
    vi.stubGlobal('fetch', ask);
    ask.mockImplementation(async (address: string) => {
        if (address.endsWith('/menu')) {
            return Response.json({ dishes: [], packages: [] });
        }
        if (address.endsWith('/change/preview')) {
            return Response.json(preview);
        }
        return address.endsWith('/change')
            ? Response.json(
                  {
                      code: ProblemCode.ChangedMeanwhile,
                      values: {
                          at: null,
                          person: null,
                          start: null,
                          state: null,
                      },
                  },
                  { status: 409 },
              )
            : Response.json(order);
    });
});

describe('changing an order', () => {
    it('keeps what was typed after a refusal, and looks again', async () => {
        show();
        const pieces = await screen.findByLabelText<HTMLInputElement>(
            'entry.pieces Soep',
        );
        fireEvent.change(pieces, { target: { value: '3' } });
        fireEvent.click(
            screen.getByRole('button', { name: 'entry.checkChange' }),
        );
        fireEvent.click(
            await screen.findByRole('button', { name: 'entry.save' }),
        );
        expect(
            await screen.findByText('problems.changed_meanwhile'),
        ).toBeTruthy();
        await waitFor(() =>
            expect(bodiesTo('/change/preview')).toHaveLength(2),
        );
        expect(pieces.value).toBe('3');
        expect(bodiesTo('/change')).toEqual([
            {
                lines: [{ lineId: 'line_soup', pieces: 3 }],
                newDishes: [],
                newPackages: [],
                payDifference: 'cash',
                previewKey: 'invented-key',
                seenState: 'received',
                tellCustomer: false,
                work: 'order',
            },
        ]);
    });

    it('shows no preview that comes after another change', async () => {
        const answers: ((answer: Response) => void)[] = [];
        const usual = ask.getMockImplementation();
        ask.mockImplementation((address: string) =>
            address.endsWith('/change/preview')
                ? new Promise((resolve) => {
                      answers.push(resolve);
                  })
                : usual?.(address),
        );
        show();
        const pieces = await screen.findByLabelText('entry.pieces Soep');
        fireEvent.change(pieces, { target: { value: '3' } });
        const check = screen.getByRole('button', { name: 'entry.checkChange' });
        fireEvent.click(check);
        await waitFor(() => expect(answers).toHaveLength(1));
        fireEvent.change(pieces, { target: { value: '4' } });
        await act(async () => answers[0]?.(Response.json(preview)));
        expect(screen.queryByRole('button', { name: 'entry.save' })).toBeNull();

        fireEvent.click(check);
        await waitFor(() => expect(answers).toHaveLength(2));
        await act(async () => answers[1]?.(Response.json(preview)));
        expect(
            await screen.findByRole('button', { name: 'entry.save' }),
        ).toBeTruthy();
    });

    it('is only for the owner', () => {
        staff.isOwner = false;
        show();
        expect(screen.getByText('entry.ownerOnly')).toBeTruthy();
        expect(ask).not.toHaveBeenCalled();
    });
});
