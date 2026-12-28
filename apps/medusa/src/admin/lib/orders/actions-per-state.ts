import { momentOf } from '@minomarkt/shared/dates';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    CORRECT_STEPS,
    ORDER_STEPS,
    TO_BE_PICKED_UP,
} from '@minomarkt/shared/values/order-steps';
import { Role } from '@minomarkt/shared/values/people';

export const OrderAction = {
    Prepare: 'prepare',
    MakeReady: 'make_ready',
    HandOver: 'hand_over',
    HandOverAfterAll: 'hand_over_after_all',
    NotPickedUp: 'not_picked_up',
    Delay: 'delay',
    Cancel: 'cancel',
    CancelAgain: 'cancel_again',
    Move: 'move',
    Change: 'change',
    ChangeContact: 'change_contact',
    Refund: 'refund',
    CorrectStep: 'correct_step',
    RefundAgain: 'refund_again',
    RecordRefund: 'record_refund',
} as const;

export type OrderAction = (typeof OrderAction)[keyof typeof OrderAction];

export interface ActionReason {
    readonly key: string;
    readonly values?: Readonly<Record<string, string>>;
}

type OrderForAction = Pick<OrderForStaff, 'pickup'> &
    Partial<Pick<OrderForStaff, 'leftToRefundCents' | 'paidCents'>>;

const ACTION_OF_STEP: Readonly<Partial<Record<OrderState, OrderAction>>> = {
    [OrderState.Preparing]: OrderAction.Prepare,
    [OrderState.Ready]: OrderAction.MakeReady,
    [OrderState.PickedUp]: OrderAction.HandOver,
    [OrderState.NotPickedUp]: OrderAction.NotPickedUp,
};

const DELAYED_IN: ReadonlySet<OrderState> = new Set([
    OrderState.Received,
    OrderState.Preparing,
]);

const OWNER_ACTIONS: readonly (readonly [
    OrderAction,
    readonly OrderState[],
])[] = [
    [OrderAction.Move, TO_BE_PICKED_UP],
    [
        OrderAction.Change,
        [
            OrderState.WaitingForPayment,
            OrderState.Received,
            OrderState.Preparing,
        ],
    ],
    [
        OrderAction.ChangeContact,
        [
            OrderState.WaitingForPayment,
            OrderState.PaymentExpired,
            OrderState.Received,
            OrderState.Preparing,
            OrderState.Ready,
            OrderState.NotPickedUp,
        ],
    ],
    [
        OrderAction.Refund,
        [
            OrderState.Received,
            OrderState.Preparing,
            OrderState.Ready,
            OrderState.PickedUp,
            OrderState.NotPickedUp,
        ],
    ],
];

function stepsOf(state: OrderState): OrderAction[] {
    if (state === OrderState.NotPickedUp) {
        return [OrderAction.HandOverAfterAll];
    }
    return ORDER_STEPS[state].flatMap((next) => ACTION_OF_STEP[next] ?? []);
}

function staffActions(state: OrderState): OrderAction[] {
    return [
        ...stepsOf(state),
        ...(DELAYED_IN.has(state) ? [OrderAction.Delay] : []),
        ...(ORDER_STEPS[state].includes(OrderState.CancelRequested)
            ? [OrderAction.Cancel]
            : []),
        ...(state === OrderState.CancelRequested
            ? [OrderAction.CancelAgain]
            : []),
    ];
}

function ownerActions(
    state: OrderState,
    hasFailedRefund: boolean,
    hasMoneyBack: boolean,
): OrderAction[] {
    const isCancelled = state === OrderState.Cancelled;
    const isUnfinished = isCancelled && hasFailedRefund;
    const mustRefund = isCancelled && hasMoneyBack;
    return [
        ...OWNER_ACTIONS.flatMap(([action, states]) =>
            states.includes(state) ? [action] : [],
        ),
        ...(CORRECT_STEPS[state].length > 0 ? [OrderAction.CorrectStep] : []),
        ...(isUnfinished ? [OrderAction.RefundAgain] : []),
        ...(mustRefund ? [OrderAction.Refund] : []),
        ...(isUnfinished || mustRefund || state === OrderState.CancelRequested
            ? [OrderAction.RecordRefund]
            : []),
    ];
}

export function actionsFor(
    state: OrderState,
    role: Role,
    hasFailedRefund = false,
    hasMoneyBack = false,
): OrderAction[] {
    return [
        ...staffActions(state),
        ...(role === Role.Owner
            ? ownerActions(state, hasFailedRefund, hasMoneyBack)
            : []),
    ];
}

export function whyNotNow(
    action: OrderAction,
    { leftToRefundCents, paidCents, pickup }: OrderForAction,
    now: Date,
): ActionReason | null {
    switch (action) {
        case OrderAction.NotPickedUp: {
            return pickup !== null && now < momentOf(pickup.day, pickup.end)
                ? { key: 'notNow.after', values: { time: pickup.end } }
                : null;
        }
        case OrderAction.Delay:
        case OrderAction.Move: {
            return pickup === null ? { key: 'notNow.noTime' } : null;
        }
        case OrderAction.Refund: {
            if (leftToRefundCents !== 0) {
                return null;
            }
            return {
                key:
                    paidCents === 0
                        ? 'notNow.notPaid'
                        : 'notNow.nothingToRefund',
            };
        }
        case OrderAction.Prepare:
        case OrderAction.MakeReady:
        case OrderAction.HandOver:
        case OrderAction.HandOverAfterAll:
        case OrderAction.Cancel:
        case OrderAction.CancelAgain:
        case OrderAction.Change:
        case OrderAction.ChangeContact:
        case OrderAction.CorrectStep:
        case OrderAction.RefundAgain:
        case OrderAction.RecordRefund: {
            return null;
        }
    }
}
