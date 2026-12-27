import { matching } from '@minomarkt/medusa/tests/matching';
import { ProblemCode } from '@minomarkt/shared/problems';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CorrectPoints } from '~/admin/routes/punten/parts/correct';

const { run, staff } = vi.hoisted(() => ({
    run: vi.fn(),
    staff: { isOwner: true, isPending: false },
}));

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => staff,
}));
vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

function show(): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <CorrectPoints customerId="cus_1" name="Noor Verzonnen" />
        </QueryClientProvider>,
    );
}

function fill(name: string, value: string): void {
    fireEvent.change(screen.getByLabelText(`correct.fields.${name}`), {
        target: { value },
    });
}

function send(): void {
    fireEvent.click(screen.getByRole('button', { name: 'correct.next' }));
}

beforeEach(() => {
    run.mockReset();
    staff.isOwner = true;
});

describe('correcting points', () => {
    it('is not there for staff', () => {
        staff.isOwner = false;
        show();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('sends the fields, and a day only with added points', async () => {
        run.mockResolvedValue({ answer: { balance: 50 }, isDone: true });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'correct.open' }));
        fill('points', '50');
        fill('expiresOn', '2099-01-09');
        fill('points', '-50');
        fill('reason', 'Verzonnen');
        send();
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    address: '/admin/shop/customers/cus_1/points',
                    body: {
                        expiresOn: null,
                        key: matching(expect.any(String)),
                        order: null,
                        points: -50,
                        reason: 'Verzonnen',
                    },
                }),
            );
        });
    });

    it('asks nothing without points and a reason', async () => {
        show();
        fireEvent.click(screen.getByRole('button', { name: 'correct.open' }));
        fill('points', '1,5');
        send();
        expect(await screen.findByText('correct.faults.points')).toBeTruthy();
        expect(screen.getByText('correct.faults.reason')).toBeTruthy();
        expect(run).not.toHaveBeenCalled();
    });

    it('shows a refused order at its field', async () => {
        run.mockResolvedValue({
            isDone: false,
            problem: {
                code: ProblemCode.DetailsMissing,
                values: { fields: [{ fault: 'invalid', field: 'order' }] },
            },
        });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'correct.open' }));
        fill('points', '50');
        fill('reason', 'Verzonnen');
        fill('order', '9999');
        send();
        expect(await screen.findByText('correct.faults.order')).toBeTruthy();
    });
});
