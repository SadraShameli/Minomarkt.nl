import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import {
    AttentionKind,
    OrderState,
    RefundState,
} from '@minomarkt/shared/values/order';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import OrderPayments from '~/admin/widgets/order-payments';

import { showOrder } from './show-order.tsx';

const { staff } = vi.hoisted(() => ({
    staff: { isOwner: true, isPending: false },
}));

vi.mock('react-i18next', () => {
    const t = (key: string, values: Record<string, unknown> = {}) =>
        [key, ...Object.values(values)].join(' ');
    return { useTranslation: () => ({ t }) };
});

vi.mock('~/admin/components/access/use-staff', () => ({
    useStaff: () => staff,
}));

type Refund = OrderForStaff['refunds'][number];

const NOW = new Date('2027-01-09T12:00:00.000Z');

function refund(changes: Partial<Refund> = {}): Refund {
    return {
        amountCents: 545,
        at: '2027-01-09T11:59:00.000Z',
        id: 'refund_one',
        ofReturnedPayment: false,
        person: { id: 'staff_noor', name: 'Noor' },
        purpose: 'order',
        reason: 'Soep was op',
        source: 'staff',
        state: 'done',
        triedAgainAt: null,
        way: 'online',
        ...changes,
    };
}

beforeEach(() => {
    staff.isOwner = true;
    vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
    return () => vi.useRealTimers();
});

describe('payments and refunds', () => {
    it.each([
        [{ state: RefundState.Requested }, /^refundStates\.requested$/],
        [
            {
                at: '2027-01-09T11:30:00.000Z',
                state: RefundState.Requested,
            },
            /^refundStates\.requestedLong$/,
        ],
        [
            {
                state: RefundState.Waiting,
                triedAgainAt: '2027-01-09T12:40:00.000Z',
            },
            /^refundStates\.waiting .*13:40/,
        ],
        [{ state: RefundState.AtMollie }, /^refundStates\.at_mollie$/],
        [{ state: RefundState.Done }, /^refundStates\.done$/],
        [{ way: 'by_hand' as const }, /^refundStates\.byHand$/],
        [{ state: RefundState.Failed }, /^refundStates\.failed$/],
        [{ purpose: 'difference' as const }, /^refundStates\.difference$/],
        [{ source: 'mollie_screen' as const }, /^refundStates\.outside$/],
        [{ ofReturnedPayment: true }, /^refundStates\.sentBack$/],
    ])('says where a refund is: %o', async (changes, words) => {
        showOrder([OrderPayments], { refunds: [refund(changes)] });
        expect(await screen.findByText(words)).toBeTruthy();
        expect(screen.getByText('Soep was op')).toBeTruthy();
    });

    it('names no person for a refund made at Mollie', async () => {
        showOrder([OrderPayments], {
            refunds: [refund({ person: null, source: 'mollie_screen' })],
        });
        await screen.findByText('refundStates.outside');
        expect(screen.queryByText(/order\.system/)).toBeNull();
    });

    it('gives the owner the two ways on after a failure, once cancelled', async () => {
        showOrder([OrderPayments], {
            attention: [
                {
                    amountCents: 545,
                    kind: AttentionKind.RefundFailed,
                    points: null,
                },
            ],
            refunds: [refund({ state: RefundState.Failed })],
            state: OrderState.Cancelled,
        });
        for (const name of ['actions.refund_again', 'actions.record_refund']) {
            expect(await screen.findByRole('button', { name })).toBeTruthy();
        }
    });

    it('gives staff no button', async () => {
        staff.isOwner = false;
        showOrder([OrderPayments]);
        await screen.findByText(/^Betaald · iDEAL$/);
        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });
});
