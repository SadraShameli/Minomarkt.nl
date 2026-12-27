import { ReviewState } from '@minomarkt/shared/values/people';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReviewForStaff } from '../../../../src/admin/routes/beoordelingen/parts/read.ts';
import { Review } from '../../../../src/admin/routes/beoordelingen/parts/review.tsx';

const { run, staff } = vi.hoisted(() => ({
    run: vi.fn(),
    staff: { isOwner: true, isPending: false },
}));

vi.mock('../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));
vi.mock(
    '../../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({ useConfirmedAction: () => ({ isRunning: false, run }) }),
);

const REVIEW: ReviewForStaff = {
    answer: null,
    answeredAt: null,
    decidedAt: null,
    decidedBy: null,
    dish: { id: 'prod_1', name: 'Verzonnen gerecht' },
    id: 'review_1',
    name: 'Verzonnen Gast',
    order: { id: 'order_1', number: '1001' },
    realBuyer: true,
    receivedAt: '2027-01-09T12:00:00.000Z',
    stars: 2,
    state: ReviewState.Waiting,
    text: 'Te koud.',
};

const onDone = vi.fn(async () => undefined);

function show(changes: Partial<ReviewForStaff> = {}): string[] {
    render(
        <MemoryRouter>
            <Review onDone={onDone} review={{ ...REVIEW, ...changes }} />
        </MemoryRouter>,
    );
    return screen.queryAllByRole('button').map((one) => one.textContent);
}

beforeEach(() => {
    vi.clearAllMocks();
    run.mockResolvedValue({ answer: {}, isDone: true });
    staff.isOwner = true;
});

describe('one review', () => {
    it('links a real buyer to the order', () => {
        show();
        expect(screen.getByText('reviews.realBuyer')).toBeTruthy();
        expect(screen.getByRole('link').getAttribute('href')).toBe(
            '/orders/order_1',
        );
    });

    it.each([
        [ReviewState.Waiting, [ReviewState.Approved, ReviewState.Refused]],
        [ReviewState.Approved, [ReviewState.Refused, ReviewState.Waiting]],
        [ReviewState.Refused, [ReviewState.Approved, ReviewState.Waiting]],
    ])('has the buttons of %s', (state, next) => {
        expect(show({ state })).toEqual([
            ...next.map((one) => `reviews.decide.${one}`),
            'reviews.answer.write',
        ]);
    });

    it('has no button for staff', () => {
        staff.isOwner = false;
        expect(show()).toEqual([]);
    });

    it('cannot be approved again when the text was erased', () => {
        expect(show({ state: ReviewState.Refused, text: null })).not.toContain(
            'reviews.decide.approved',
        );
    });

    it('sends the state that was seen', async () => {
        show();
        fireEvent.click(
            screen.getByRole('button', { name: 'reviews.decide.approved' }),
        );
        await waitFor(() => {
            expect(onDone).toHaveBeenCalled();
        });
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                body: {
                    seen: ReviewState.Waiting,
                    state: ReviewState.Approved,
                },
            }),
        );
    });

    it('saves and removes the answer of the shop', async () => {
        show();
        fireEvent.click(
            screen.getByRole('button', { name: 'reviews.answer.write' }),
        );
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: ' Dank je wel! ' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'reviews.answer.save' }),
        );
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: { answer: 'Dank je wel!', seen: null },
                }),
            );
        });
    });

    it('removes only the answer that was seen, and refreshes', async () => {
        run.mockResolvedValue({ isDone: false, problem: null });
        show({ answer: 'Dank!', answeredAt: '2027-01-09T13:00:00.000Z' });
        fireEvent.click(
            screen.getByRole('button', { name: 'reviews.answer.remove' }),
        );
        await waitFor(() => {
            expect(onDone).toHaveBeenCalled();
        });
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                body: { answer: null, seen: '2027-01-09T13:00:00.000Z' },
            }),
        );
    });
});
