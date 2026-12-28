import {
    at,
    inventCash,
    inventChange,
    inventFacts,
    inventLog,
    inventPoints,
    inventRefund,
    ORDER,
    SAM,
} from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import {
    MessageChannel,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import {
    CouponUseState,
    HistoryKind,
    JobState,
    OrderState,
    PaymentState,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import { historyOf } from '~/workflows/staff-orders/read/history';

const NO_PAYMENTS = { online: [] };

const MOVED = {
    newStart: at('17:15').toISOString(),
    oldStart: at('17:00').toISOString(),
};

describe('historyOf', () => {
    it('puts everything in one list, newest first', () => {
        const history = historyOf(
            inventFacts({
                changes: [
                    inventChange(null, OrderState.WaitingForPayment, '10:00'),
                    inventChange(
                        OrderState.WaitingForPayment,
                        OrderState.Received,
                        '10:03',
                    ),
                ],
                money: { refunds: [inventRefund()] },
                prints: [
                    {
                        id: 'printev_one',
                        person: null,
                        state: JobState.Submitted,
                        time: at('10:04'),
                    },
                ],
            }),
        );
        expect(history.map(({ at: moment, kind }) => [kind, moment])).toEqual([
            [HistoryKind.Refund, at('12:03').toISOString()],
            [HistoryKind.Print, at('10:04').toISOString()],
            [HistoryKind.State, at('10:03').toISOString()],
            [HistoryKind.Payment, at('10:02').toISOString()],
            [HistoryKind.State, at('10:00').toISOString()],
        ]);
    });

    it('shows a step of staff once, with person and channel', () => {
        const step = {
            channel: Channel.Telegram,
            person: SAM.id,
        } as const;
        expect(
            historyOf(
                inventFacts({
                    changes: [
                        inventChange(
                            OrderState.Received,
                            OrderState.Preparing,
                            '11:00',
                            step,
                        ),
                    ],
                    logs: [
                        inventLog(StaffAction.OrderStep, {
                            from: OrderState.Received,
                            to: OrderState.Preparing,
                        }),
                    ],
                    money: NO_PAYMENTS,
                }),
            ),
        ).toMatchObject([
            {
                channel: Channel.Telegram,
                kind: HistoryKind.State,
                person: SAM,
            },
        ]);
    });

    it('shows a step that the owner put back, and the step itself', () => {
        const { PickedUp, Ready } = OrderState;
        const history = historyOf(
            inventFacts({
                changes: [
                    inventChange(Ready, PickedUp, '17:00'),
                    inventChange(PickedUp, Ready, '17:05', {
                        channel: Channel.Dashboard,
                        person: SAM.id,
                    }),
                ],
                money: NO_PAYMENTS,
            }),
        );
        expect(history).toMatchObject([
            { from: PickedUp, person: SAM, to: Ready },
            { from: Ready, to: PickedUp },
        ]);
    });

    it('leaves out a step that was undone by a fault', () => {
        const { Preparing, Received } = OrderState;
        expect(
            historyOf(
                inventFacts({
                    changes: [
                        inventChange(Received, Preparing, '11:00'),
                        inventChange(Preparing, Received, '11:01', {
                            reason: 'undone',
                        }),
                    ],
                    money: NO_PAYMENTS,
                }),
            ),
        ).toEqual([]);
    });

    it('shows a delay with the old and the new time', () => {
        const logs = [
            inventLog(StaffAction.OrderDelay, { minutes: 15, ...MOVED }),
        ];
        expect(
            historyOf(inventFacts({ logs, money: NO_PAYMENTS })),
        ).toMatchObject([
            {
                from: { end: '18:15', start: '18:00' },
                kind: HistoryKind.Move,
                to: { day: '2027-01-09', end: '18:30', start: '18:15' },
            },
        ]);
    });

    it('shows the old and new total of a change', () => {
        const logs = [
            inventLog(StaffAction.OrderChange, {
                newCents: 1200,
                oldCents: 1090,
            }),
        ];
        expect(
            historyOf(inventFacts({ logs, money: NO_PAYMENTS })),
        ).toMatchObject([
            { kind: HistoryKind.Change, newCents: 1200, oldCents: 1090 },
        ]);
    });

    it('shows a refused action, but not a move that was undone', () => {
        const refused = inventLog(
            StaffAction.OrderCancel,
            { problem: 'not_allowed' },
            { result: ActionResult.Refused },
        );
        const move = inventLog(StaffAction.OrderMove, MOVED);
        const undone = {
            ...move,
            id: 'log_undone',
            result: ActionResult.Failed,
            time: at('11:01'),
        };
        const history = historyOf(
            inventFacts({ logs: [refused, move, undone], money: NO_PAYMENTS }),
        );
        expect(history).toHaveLength(2);
        expect(history).toMatchObject([
            { action: StaffAction.OrderMove, result: ActionResult.Failed },
            { action: StaffAction.OrderCancel, result: ActionResult.Refused },
        ]);
    });

    it('shows cash and that it was taken back', () => {
        const cash = [
            inventCash({
                taken_back_at: at('17:05'),
                taken_back_by: SAM.id,
            }),
        ];
        expect(
            historyOf(inventFacts({ money: { cash, online: [] } })),
        ).toMatchObject([
            { person: SAM, state: PaymentState.Canceled },
            { person: SAM, state: PaymentState.Paid },
        ]);
    });

    it('shows points that count and both moments of a coupon', () => {
        const history = historyOf(
            inventFacts({
                coupons: [
                    {
                        cart_id: null,
                        code: 'WELKOM',
                        created_at: at('10:00'),
                        customer_id: null,
                        deleted_at: null,
                        email_key: null,
                        hold_until: null,
                        id: 'coupuse_one',
                        order_id: ORDER,
                        phone_key: null,
                        promotion_id: 'promo_one',
                        state: CouponUseState.GivenBack,
                        updated_at: at('13:00'),
                    },
                ],
                money: NO_PAYMENTS,
                points: [
                    inventPoints(PointsKind.Earned, 23, PointsState.Void),
                    inventPoints(PointsKind.Earned, 23),
                ],
            }),
        );
        expect(
            history.filter(({ kind }) => kind === HistoryKind.Points),
        ).toMatchObject([{ points: 23, pointsKind: PointsKind.Earned }]);
        expect(
            history.filter(({ kind }) => kind === HistoryKind.Coupon),
        ).toMatchObject([
            { code: 'WELKOM', givenBack: true },
            { code: 'WELKOM', givenBack: false },
        ]);
    });

    it('names who sent a mail by hand, in one line', () => {
        const history = historyOf(
            inventFacts({
                logs: [
                    inventLog(StaffAction.OrderMail, {
                        kind: MessageKind.OrderDetails,
                        messageId: 'msg_one',
                    }),
                ],
                messages: [
                    {
                        attempts: 1,
                        canTryAgain: false,
                        channel: MessageChannel.Email,
                        dueAt: at('11:00'),
                        error: null,
                        id: 'msg_one',
                        kind: MessageKind.OrderDetails,
                        label: 'Gegevens',
                        place: null,
                        queuedAt: at('11:00'),
                        result: null,
                        sentAt: at('11:01'),
                        state: MessageState.Sent,
                        subject: { id: ORDER, type: 'order' },
                    },
                ],
                money: NO_PAYMENTS,
            }),
        );
        expect(history).toMatchObject([
            {
                kind: HistoryKind.Message,
                message: MessageKind.OrderDetails,
                person: SAM,
            },
        ]);
    });
});
