import { amountText, keptTogether } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents, Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    LatePayment,
    OrderState,
    PaymentState,
    PayState,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import { DrawingName } from '~/components/drawings/names';
import type { Translator } from '~/lib/i18n/translator';

export const OrderRow = {
    PaymentBeingMade: 1,
    PaymentOpen: 2,
    PaymentFailed: 3,
    ExpiredStillFree: 4,
    ExpiredTimeOver: 5,
    ExpiredTimeGone: 6,
    ExpiredPartsGone: 7,
    ExpiredBankChecks: 8,
    ReceivedPaid: 9,
    ReceivedNothingToPay: 10,
    ReceivedToPayInShop: 11,
    PaidAfterTime: 12,
    PaidWhenFull: 13,
    Preparing: 14,
    Ready: 15,
    PickedUp: 16,
    NotPickedUpPaid: 17,
    NotPickedUpUnpaid: 18,
    CancelRequested: 19,
    CancelledUnpaid: 20,
    CancelledMoneyOnItsWay: 21,
    CancelledMoneyBack: 22,
    CancelledRefundFailed: 23,
} as const;

export type OrderRow = (typeof OrderRow)[keyof typeof OrderRow];

export const OrderTone = { Dark: 'dark', Sand: 'sand' } as const;

export type OrderTone = (typeof OrderTone)[keyof typeof OrderTone];

export const OrderAction = {
    Again: 'again',
    Cancel: 'cancel',
    Change: 'change',
    Contact: 'contact',
    ContinuePaying: 'continue_paying',
    OtherWay: 'other_way',
    Pay: 'pay',
    Refresh: 'refresh',
    Review: 'review',
    SignIn: 'sign_in',
    Withdraw: 'withdraw',
} as const;

export type OrderAction = (typeof OrderAction)[keyof typeof OrderAction];

export const OrderExtra = {
    Chargeback: 'chargeback',
    Difference: 'difference',
    OnlineFailed: 'online_failed',
    OnlineOpen: 'online_open',
    PaidTwice: 'paid_twice',
    PaidTwiceStillOwed: 'paid_twice_still_owed',
    PointsEarned: 'points_earned',
    PointsExpected: 'points_expected',
    PointsGivenBack: 'points_given_back',
    PointsInvitation: 'points_invitation',
    PointsTakenOff: 'points_taken_off',
    TimeChanged: 'time_changed',
    WithdrawalAsked: 'withdrawal_asked',
} as const;

export type OrderExtra = (typeof OrderExtra)[keyof typeof OrderExtra];

export interface OrderButton {
    readonly action: OrderAction;
    readonly address: string | null;
    readonly label: string;
}

export interface OrderExtraLine {
    readonly buttons: readonly OrderButton[];
    readonly kind: OrderExtra;
    readonly text: string;
}

export interface OrderStep {
    readonly drawing: (typeof STEPS)[number]['drawing'];
    readonly isCurrent: boolean;
    readonly isDone: boolean;
    readonly label: string;
    readonly moment: Moment | null;
}

export interface LaterText {
    readonly afterSeconds: number;
    readonly since: Moment;
    readonly text: string;
}

export interface OrderWords {
    readonly locale: Locale;
    readonly t: Translator<'order'>;
}

export interface OrderAround extends OrderWords {
    readonly isSignedIn: boolean;
    readonly phone: string;
    readonly pointsAreOn: boolean;
    readonly ways: ConfirmationWays;
}

export interface OrderStateView {
    readonly buttons: readonly OrderButton[];
    readonly drawing: DrawingName;
    readonly extras: readonly OrderExtraLine[];
    readonly laterText: LaterText | null;
    readonly momentLabel: string;
    readonly row: OrderRow;
    readonly steps: readonly OrderStep[];
    readonly text: string;
    readonly title: string;
    readonly tone: OrderTone;
}

const START_SECONDS = 20;

const TITLES = {
    [OrderRow.PaymentBeingMade]: 'waiting',
    [OrderRow.PaymentOpen]: 'waiting',
    [OrderRow.PaymentFailed]: 'failed',
    [OrderRow.ExpiredStillFree]: 'notPaid',
    [OrderRow.ExpiredTimeOver]: 'notPaid',
    [OrderRow.ExpiredTimeGone]: 'notPaid',
    [OrderRow.ExpiredPartsGone]: 'notPaid',
    [OrderRow.ExpiredBankChecks]: 'notConfirmed',
    [OrderRow.ReceivedPaid]: 'placed',
    [OrderRow.ReceivedNothingToPay]: 'placed',
    [OrderRow.ReceivedToPayInShop]: 'placed',
    [OrderRow.PaidAfterTime]: 'paymentReceived',
    [OrderRow.PaidWhenFull]: 'paymentReceived',
    [OrderRow.Preparing]: 'placed',
    [OrderRow.Ready]: 'ready',
    [OrderRow.PickedUp]: 'pickedUp',
    [OrderRow.NotPickedUpPaid]: 'notPickedUp',
    [OrderRow.NotPickedUpUnpaid]: 'notPickedUp',
    [OrderRow.CancelRequested]: 'cancelling',
    [OrderRow.CancelledUnpaid]: 'cancelled',
    [OrderRow.CancelledMoneyOnItsWay]: 'cancelled',
    [OrderRow.CancelledMoneyBack]: 'moneyBack',
    [OrderRow.CancelledRefundFailed]: 'cancelled',
} as const satisfies Readonly<Record<OrderRow, string>>;

const STEPS = [
    {
        drawing: DrawingName.AccountPhone,
        name: 'received',
        state: OrderState.Received,
    },
    {
        drawing: DrawingName.Grill,
        name: 'preparing',
        state: OrderState.Preparing,
    },
    {
        drawing: DrawingName.Bag,
        name: 'ready',
        state: OrderState.Ready,
    },
    {
        drawing: DrawingName.Wrap,
        name: 'pickedUp',
        state: OrderState.PickedUp,
    },
] as const;

const ATTEMPTS_OPEN: readonly PaymentState[] = [
    PaymentState.Creating,
    PaymentState.Open,
    PaymentState.Pending,
    PaymentState.Paid,
];

const ATTEMPTS_FAILED: readonly PaymentState[] = [
    PaymentState.Failed,
    PaymentState.Canceled,
    PaymentState.Expired,
];

const ATTEMPTS_BEING_MADE: ReadonlySet<PaymentState> = new Set([
    PaymentState.Creating,
    PaymentState.Replaced,
]);

const POINTS = 'gonePoints';
const COUPON = 'goneCoupon';
const DISH = 'goneDish';

type Gone = typeof COUPON | typeof DISH | typeof POINTS;

const GONE: Readonly<Partial<Record<ProblemCode, Gone>>> = {
    [ProblemCode.PointsTooFew]: POINTS,
    [ProblemCode.PointsMinimum]: POINTS,
    [ProblemCode.PointsMaximum]: POINTS,
    [ProblemCode.CouponUnknown]: COUPON,
    [ProblemCode.CouponExpired]: COUPON,
    [ProblemCode.CouponMinimum]: COUPON,
    [ProblemCode.CouponMaximum]: COUPON,
    [ProblemCode.CouponUsed]: COUPON,
    [ProblemCode.CouponStandsAlone]: COUPON,
    [ProblemCode.CouponNotForThese]: COUPON,
    [ProblemCode.CouponNotForAll]: COUPON,
    [ProblemCode.CouponNotOnOffer]: COUPON,
    [ProblemCode.CouponEmail]: COUPON,
    [ProblemCode.NotEnoughStock]: DISH,
    [ProblemCode.DishOff]: DISH,
    [ProblemCode.DishGone]: DISH,
    [ProblemCode.ChoiceOff]: DISH,
};

export function refundSums({ chargeback, paidCents, refunds }: OrderView) {
    const sumOf = (...states: readonly RefundState[]): Cents =>
        refunds
            .filter(({ state }) => states.includes(state))
            .reduce((sum, { amountCents }) => sum + amountCents, 0);
    const done = sumOf(RefundState.Done);
    return {
        done,
        hasFailed: refunds.some(({ state }) => state === RefundState.Failed),
        left: Math.max(0, paidCents - done - (chargeback?.amountCents ?? 0)),
        onItsWay: sumOf(
            RefundState.Requested,
            RefundState.Waiting,
            RefundState.AtMollie,
        ),
    };
}

function isToPayInShop({ openCents, payState, way }: OrderView): boolean {
    return (
        way === WayToPay.Cash && payState === PayState.ToPay && openCents > 0
    );
}

function rowOfWaiting({ lastAttempt }: OrderView): OrderRow {
    if (lastAttempt === null || ATTEMPTS_BEING_MADE.has(lastAttempt.state)) {
        return OrderRow.PaymentBeingMade;
    }
    return ATTEMPTS_FAILED.includes(lastAttempt.state)
        ? OrderRow.PaymentFailed
        : OrderRow.PaymentOpen;
}

function rowOfExpired({ lastAttempt, possible }: OrderView): OrderRow {
    if (possible.pay.possible) {
        return OrderRow.ExpiredStillFree;
    }
    const { code } = possible.pay.reason;
    if (code === ProblemCode.TimeInvalid) {
        return lastAttempt?.state === PaymentState.Pending
            ? OrderRow.ExpiredBankChecks
            : OrderRow.ExpiredTimeOver;
    }
    return GONE[code] === undefined
        ? OrderRow.ExpiredTimeGone
        : OrderRow.ExpiredPartsGone;
}

function rowOfLate({ late }: OrderView): OrderRow | null {
    if (late === null) {
        return null;
    }
    return late === LatePayment.Over
        ? OrderRow.PaidAfterTime
        : OrderRow.PaidWhenFull;
}

function rowOfReceived(view: OrderView): OrderRow {
    if (isToPayInShop(view)) {
        return OrderRow.ReceivedToPayInShop;
    }
    return view.payState === PayState.ToPay
        ? OrderRow.ReceivedNothingToPay
        : OrderRow.ReceivedPaid;
}

function rowOfCancelled(view: OrderView): OrderRow {
    if (view.paidCents === 0) {
        return OrderRow.CancelledUnpaid;
    }
    const { hasFailed, left, onItsWay } = refundSums(view);
    if (left === 0) {
        return OrderRow.CancelledMoneyBack;
    }
    return hasFailed && left > onItsWay
        ? OrderRow.CancelledRefundFailed
        : OrderRow.CancelledMoneyOnItsWay;
}

const ROW_OF: Readonly<Record<OrderState, (view: OrderView) => OrderRow>> = {
    [OrderState.WaitingForPayment]: rowOfWaiting,
    [OrderState.PaymentExpired]: rowOfExpired,
    [OrderState.Received]: (view) => rowOfLate(view) ?? rowOfReceived(view),
    [OrderState.Preparing]: (view) => rowOfLate(view) ?? OrderRow.Preparing,
    [OrderState.Ready]: () => OrderRow.Ready,
    [OrderState.PickedUp]: () => OrderRow.PickedUp,
    [OrderState.NotPickedUp]: ({ payState }) =>
        payState === PayState.ToPay
            ? OrderRow.NotPickedUpUnpaid
            : OrderRow.NotPickedUpPaid,
    [OrderState.CancelRequested]: () => OrderRow.CancelRequested,
    [OrderState.Cancelled]: rowOfCancelled,
};

type RowText = (view: OrderView, around: OrderAround) => string;

function amountIn({ locale }: OrderWords, cents: Cents): string {
    return amountText(cents, { locale });
}

function payInShopText({ openCents }: OrderView, words: OrderWords): string {
    return words.t('texts.payAtPickup', { amount: amountIn(words, openCents) });
}

export function isConfirmed(
    { contact }: Pick<OrderView, 'contact'>,
    { confirmsByMail, confirmsBySms }: ConfirmationWays,
): boolean {
    return contact.email ? confirmsByMail : confirmsBySms;
}

function confirmationText(
    view: OrderView,
    { t, ways }: OrderAround,
): string {
    if (!isConfirmed(view, ways)) {
        return t('texts.notConfirmed');
    }
    return t(
        view.contact.email ? 'texts.confirmedByMail' : 'texts.confirmedBySms',
    );
}

const receivedText: RowText = (view, around) =>
    `${around.t('texts.received')} ${confirmationText(view, around)}`;

const openPaymentText: RowText = ({ contact }, { t, ways }) =>
    t(
        contact.email && ways.confirmsByMail
            ? 'texts.openByMail'
            : 'texts.open',
    );

const failedText: RowText = ({ heldUntil }, { t }) => {
    const unpaid = t('texts.failed');
    return heldUntil === null
        ? unpaid
        : `${unpaid} ${t('texts.held', { time: timeOf(new Date(heldUntil)) })}`;
};

const goneText: RowText = ({ possible }, { t }) => {
    const gone = possible.pay.possible
        ? undefined
        : GONE[possible.pay.reason.code];
    return t(`texts.${gone ?? DISH}`);
};

const readyText: RowText = (view, around) => {
    const ready = around.t('texts.ready');
    return isToPayInShop(view)
        ? `${ready} ${payInShopText(view, around)}`
        : ready;
};

const notPickedUpText: RowText = (_view, { phone, t }) =>
    t('texts.notPickedUp', { phone });

const TEXTS: Readonly<Record<OrderRow, RowText>> = {
    [OrderRow.PaymentBeingMade]: (_view, { t }) => t('texts.beingMade'),
    [OrderRow.PaymentOpen]: openPaymentText,
    [OrderRow.PaymentFailed]: failedText,
    [OrderRow.ExpiredStillFree]: (_view, { t }) => t('texts.stillFree'),
    [OrderRow.ExpiredTimeOver]: (_view, { phone, t }) =>
        t('texts.timeOver', { phone }),
    [OrderRow.ExpiredTimeGone]: (_view, { phone, t }) =>
        t('texts.timeGone', { phone }),
    [OrderRow.ExpiredPartsGone]: goneText,
    [OrderRow.ExpiredBankChecks]: (_view, { phone, t }) =>
        t('texts.bankChecks', { phone }),
    [OrderRow.ReceivedPaid]: receivedText,
    [OrderRow.ReceivedNothingToPay]: receivedText,
    [OrderRow.ReceivedToPayInShop]: (view, around) =>
        `${receivedText(view, around)} ${payInShopText(view, around)}`,
    [OrderRow.PaidAfterTime]: (_view, { phone, t }) =>
        t('texts.paidAfterTime', { phone }),
    [OrderRow.PaidWhenFull]: (_view, { phone, t }) =>
        t('texts.paidWhenFull', { phone }),
    [OrderRow.Preparing]: (_view, { t }) => t('texts.preparing'),
    [OrderRow.Ready]: readyText,
    [OrderRow.PickedUp]: (_view, { t }) => t('texts.pickedUp'),
    [OrderRow.NotPickedUpPaid]: notPickedUpText,
    [OrderRow.NotPickedUpUnpaid]: notPickedUpText,
    [OrderRow.CancelRequested]: (_view, { phone, t }) =>
        t('texts.cancelRequested', { phone }),
    [OrderRow.CancelledUnpaid]: (_view, { t }) => t('texts.cancelled'),
    [OrderRow.CancelledMoneyOnItsWay]: (view, around) =>
        around.t('texts.moneyOnItsWay', {
            amount: amountIn(around, refundSums(view).left),
        }),
    [OrderRow.CancelledMoneyBack]: (_view, { t }) => t('texts.moneyBack'),
    [OrderRow.CancelledRefundFailed]: (_view, { phone, t }) =>
        t('texts.refundFailed', { phone }),
};

function buttonIf(
    isShown: boolean,
    action: OrderAction,
    label: string,
    address: string | null = null,
): OrderButton[] {
    return isShown ? [{ action, address, label }] : [];
}

function continueButton(
    { lastAttempt }: OrderView,
    t: OrderWords['t'],
): OrderButton[] {
    const address = lastAttempt?.payAddress ?? null;
    return buttonIf(
        address !== null,
        OrderAction.ContinuePaying,
        t('actions.continuePaying'),
        address,
    );
}

function payOnlineButton(
    { possible }: OrderView,
    t: OrderWords['t'],
): OrderButton[] {
    return buttonIf(
        possible.pay.possible,
        OrderAction.Pay,
        t('actions.payOnline'),
    );
}

function buttonsOfUnpaid(
    row: OrderRow,
    view: OrderView,
    t: OrderWords['t'],
): OrderButton[] {
    const { possible } = view;
    const pay = buttonIf(
        possible.pay.possible,
        OrderAction.Pay,
        t('actions.payAgain'),
    );
    const otherWay = buttonIf(
        possible.otherWay.possible,
        OrderAction.OtherWay,
        t('actions.otherWay'),
    );
    const change = buttonIf(
        possible.change.possible,
        OrderAction.Change,
        t('actions.change'),
    );
    const cancel = buttonIf(
        possible.cancel.possible,
        OrderAction.Cancel,
        t('actions.cancel'),
    );
    if (row === OrderRow.PaymentBeingMade) {
        return [...pay, ...change, ...cancel];
    }
    if (row === OrderRow.PaymentOpen) {
        return [
            ...buttonIf(true, OrderAction.Refresh, t('actions.refresh')),
            ...continueButton(view, t),
            ...change,
            ...cancel,
        ];
    }
    if (row <= OrderRow.ExpiredStillFree) {
        return [...pay, ...otherWay, ...change, ...cancel];
    }
    return buttonIf(
        possible.change.possible,
        OrderAction.Change,
        t('actions.again'),
    );
}

function isMissed(row: OrderRow): boolean {
    return row === OrderRow.PaidAfterTime || row === OrderRow.PaidWhenFull;
}

function isPlaced(row: OrderRow): boolean {
    return row >= OrderRow.ReceivedPaid && row <= OrderRow.NotPickedUpUnpaid;
}

function hasSteps(row: OrderRow): boolean {
    return isPlaced(row) && row <= OrderRow.PickedUp;
}

function hasAttemptLine(view: OrderView): boolean {
    const { lastAttempt, state } = view;
    return (
        lastAttempt !== null &&
        TO_BE_PICKED_UP.includes(state) &&
        isToPayInShop(view) &&
        [...ATTEMPTS_OPEN, ...ATTEMPTS_FAILED].includes(lastAttempt.state)
    );
}

function buttonsOfPlaced(
    row: OrderRow,
    view: OrderView,
    t: OrderWords['t'],
): OrderButton[] {
    const { possible, state } = view;
    const isPaidOnlineHere =
        TO_BE_PICKED_UP.includes(state) &&
        isToPayInShop(view) &&
        !hasAttemptLine(view);
    return [
        ...(isPaidOnlineHere ? payOnlineButton(view, t) : []),
        ...buttonIf(
            possible.again.possible,
            OrderAction.Again,
            t('actions.again'),
        ),
        ...buttonIf(
            hasSteps(row) && !isMissed(row),
            OrderAction.Review,
            t('actions.review'),
        ),
        ...buttonIf(
            possible.withdraw.possible,
            OrderAction.Withdraw,
            t('actions.withdraw'),
        ),
    ];
}

function lineIf(
    isShown: boolean,
    kind: OrderExtra,
    text: string,
    buttons: readonly OrderButton[] = [],
): OrderExtraLine[] {
    return isShown ? [{ buttons, kind, text }] : [];
}

function attemptLines(
    view: OrderView,
    words: OrderWords,
): OrderExtraLine[] {
    const { t } = words;
    if (!hasAttemptLine(view) || view.lastAttempt === null) {
        return [];
    }
    return ATTEMPTS_FAILED.includes(view.lastAttempt.state)
        ? lineIf(
              true,
              OrderExtra.OnlineFailed,
              t('extras.onlineFailed', {
                  amount: amountIn(words, view.openCents),
              }),
              payOnlineButton(view, t),
          )
        : lineIf(
              true,
              OrderExtra.OnlineOpen,
              t('extras.onlineOpen'),
              continueButton(view, t),
          );
}

export function differenceText(
    view: OrderView,
    words: OrderWords,
): string | null {
    const { openCents, payState, state } = view;
    return openCents > 0 &&
        TO_BE_PICKED_UP.includes(state) &&
        payState !== PayState.ChargedBack &&
        !isToPayInShop(view)
        ? words.t('extras.differenceAmount', {
              amount: amountIn(words, openCents),
          })
        : null;
}

function moneyLines(view: OrderView, around: OrderAround): OrderExtraLine[] {
    const { phone, t } = around;
    const { chargeback, possible, returnedCents, returningCents } = view;
    const difference = differenceText(view, around);
    return [
        ...lineIf(
            difference !== null,
            OrderExtra.Difference,
            t('extras.difference', { difference: difference ?? '' }),
            buttonIf(
                possible.pay.possible,
                OrderAction.Pay,
                t('actions.payDifference'),
            ),
        ),
        ...lineIf(
            returnedCents > 0,
            OrderExtra.PaidTwice,
            t('extras.paidTwice', {
                amount: amountIn(around, returnedCents),
            }),
        ),
        ...lineIf(
            returningCents > 0,
            OrderExtra.PaidTwiceStillOwed,
            t('extras.paidTwiceStillOwed', {
                amount: amountIn(around, returningCents),
            }),
        ),
        ...lineIf(
            chargeback !== null,
            OrderExtra.Chargeback,
            t('extras.chargeback', { phone }),
        ),
    ];
}

function pointsLines(
    row: OrderRow,
    { account, points }: OrderView,
    { isSignedIn, pointsAreOn, t }: OrderAround,
): OrderExtraLine[] {
    const { earned, expected, givenBack, takenOff } = points ?? {
        earned: 0,
        expected: 0,
        givenBack: 0,
        takenOff: 0,
    };
    return [
        ...lineIf(
            expected > 0 && hasSteps(row),
            OrderExtra.PointsExpected,
            t('extras.pointsExpected', { count: expected }),
        ),
        ...lineIf(
            earned > 0,
            OrderExtra.PointsEarned,
            t('extras.pointsEarned', { count: earned }),
        ),
        ...lineIf(
            takenOff > 0,
            OrderExtra.PointsTakenOff,
            t('extras.pointsTakenOff', { count: takenOff }),
        ),
        ...lineIf(
            givenBack > 0,
            OrderExtra.PointsGivenBack,
            t('extras.pointsGivenBack', { count: givenBack }),
        ),
        ...lineIf(
            isPlaced(row) && !account && !isSignedIn && pointsAreOn,
            OrderExtra.PointsInvitation,
            t('extras.pointsInvitation'),
            buttonIf(true, OrderAction.SignIn, t('actions.signIn')),
        ),
    ];
}

function stepsOf(
    { placedAt, state }: OrderView,
    t: OrderWords['t'],
): OrderStep[] {
    const reached = STEPS.findIndex((step) => step.state === state);
    return STEPS.map(({ drawing, name }, place) => ({
        drawing,
        isCurrent: place === reached,
        isDone: place < reached,
        label: t(`steps.${name}`),
        moment: place === 0 ? placedAt : null,
    }));
}

function laterTextOf(
    row: OrderRow,
    { lastAttempt, placedAt }: OrderView,
    t: OrderWords['t'],
): LaterText | null {
    return row === OrderRow.PaymentBeingMade
        ? {
              afterSeconds: START_SECONDS,
              since: lastAttempt?.startedAt ?? placedAt,
              text: t('texts.notStarted'),
          }
        : null;
}

export function orderState(
    view: OrderView,
    given: OrderAround,
): OrderStateView {
    const { locale, t } = given;
    const around = { ...given, phone: keptTogether(given.phone, locale) };
    const row = ROW_OF[view.state](view);
    const isSure = isPlaced(row) && !isMissed(row);
    return {
        buttons: [
            ...(row < OrderRow.ReceivedPaid
                ? buttonsOfUnpaid(row, view, t)
                : buttonsOfPlaced(row, view, t)),
            ...buttonIf(true, OrderAction.Contact, t('actions.contact')),
        ],
        drawing: isSure ? DrawingName.FilledBag : DrawingName.Clock,
        extras: [
            ...lineIf(
                view.pickupChanged && TO_BE_PICKED_UP.includes(view.state),
                OrderExtra.TimeChanged,
                t('extras.timeChanged'),
            ),
            ...lineIf(
                view.withdrawalAskedAt !== null,
                OrderExtra.WithdrawalAsked,
                t('extras.withdrawalAsked'),
            ),
            ...attemptLines(view, around),
            ...moneyLines(view, around),
            ...pointsLines(row, view, around),
        ],
        laterText: laterTextOf(row, view, t),
        momentLabel: t(isSure ? 'facts.moment' : 'facts.chosenMoment'),
        row,
        steps: hasSteps(row) ? stepsOf(view, t) : [],
        text: TEXTS[row](view, around),
        title: t(`titles.${TITLES[row]}`),
        tone: isSure ? OrderTone.Dark : OrderTone.Sand,
    };
}
