import { amountText } from '@minomarkt/shared/amounts';
import { timeOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Cents, Moment } from '@minomarkt/shared/shapes/basics';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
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

export interface OrderAround {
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

const TITLES: Readonly<Record<OrderRow, string>> = {
    [OrderRow.PaymentBeingMade]: 'We wachten op je betaling',
    [OrderRow.PaymentOpen]: 'We wachten op je betaling',
    [OrderRow.PaymentFailed]: 'Betaling niet gelukt',
    [OrderRow.ExpiredStillFree]: 'Niet betaald',
    [OrderRow.ExpiredTimeOver]: 'Niet betaald',
    [OrderRow.ExpiredTimeGone]: 'Niet betaald',
    [OrderRow.ExpiredPartsGone]: 'Niet betaald',
    [OrderRow.ExpiredBankChecks]: 'Betaling niet bevestigd',
    [OrderRow.ReceivedPaid]: 'Bestelling geplaatst!',
    [OrderRow.ReceivedNothingToPay]: 'Bestelling geplaatst!',
    [OrderRow.ReceivedToPayInShop]: 'Bestelling geplaatst!',
    [OrderRow.PaidAfterTime]: 'Betaling ontvangen',
    [OrderRow.PaidWhenFull]: 'Betaling ontvangen',
    [OrderRow.Preparing]: 'Bestelling geplaatst!',
    [OrderRow.Ready]: 'Klaar voor afhalen',
    [OrderRow.PickedUp]: 'Opgehaald',
    [OrderRow.NotPickedUpPaid]: 'Niet opgehaald',
    [OrderRow.NotPickedUpUnpaid]: 'Niet opgehaald',
    [OrderRow.CancelRequested]: 'We annuleren je bestelling',
    [OrderRow.CancelledUnpaid]: 'Bestelling geannuleerd',
    [OrderRow.CancelledMoneyOnItsWay]: 'Bestelling geannuleerd',
    [OrderRow.CancelledMoneyBack]: 'Bestelling terugbetaald',
    [OrderRow.CancelledRefundFailed]: 'Bestelling geannuleerd',
};

const STEPS = [
    {
        drawing: DrawingName.AccountPhone,
        label: 'Ontvangen',
        state: OrderState.Received,
    },
    {
        drawing: DrawingName.Grill,
        label: 'In voorbereiding',
        state: OrderState.Preparing,
    },
    {
        drawing: DrawingName.Bag,
        label: 'Klaar voor afhalen',
        state: OrderState.Ready,
    },
    {
        drawing: DrawingName.Wrap,
        label: 'Opgehaald',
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

const ATTEMPTS_BEING_MADE: readonly PaymentState[] = [
    PaymentState.Creating,
    PaymentState.Replaced,
];

const POINTS = 'je punten zijn';
const COUPON = 'je kortingscode is';
const DISH = 'een gerecht is';

const GONE: Readonly<Partial<Record<ProblemCode, string>>> = {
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

function pointsText(points: number): string {
    return points === 1 ? '1 Mino Punt' : `${points} Mino Punten`;
}

export function refundSums({ chargeback, paidCents, refunds }: OrderView) {
    const sumOf = (...states: readonly RefundState[]): Cents =>
        refunds
            .filter(({ state }) => states.includes(state))
            .reduce((sum, { amountCents }) => sum + amountCents, 0);
    const done = sumOf(RefundState.Done);
    return {
        done,
        hasFailed: refunds.some(({ state }) => state === RefundState.Failed),
        left: Math.max(
            0,
            paidCents - done - (chargeback?.amountCents ?? 0),
        ),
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
    if (
        lastAttempt === null ||
        ATTEMPTS_BEING_MADE.includes(lastAttempt.state)
    ) {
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

function payInShopText({ openCents }: OrderView): string {
    return `Je betaalt ${amountText(openCents)} als je je bestelling ophaalt.`;
}

export function isConfirmed(
    { contact }: Pick<OrderView, 'contact'>,
    { confirmsByMail, confirmsBySms }: ConfirmationWays,
): boolean {
    return contact.email ? confirmsByMail : confirmsBySms;
}

function confirmationText(view: OrderView, ways: ConfirmationWays): string {
    if (!isConfirmed(view, ways)) {
        return 'Je krijgt hiervan geen bevestiging per e-mail of sms. Deze pagina is je bewijs, dus bewaar de link.';
    }
    return view.contact.email
        ? 'Je ontvangt een bevestiging per e-mail.'
        : 'Je ontvangt een sms met een link naar deze pagina.';
}

function receivedText(view: OrderView, { ways }: OrderAround): string {
    return `We hebben je bestelling ontvangen en gaan ermee aan de slag. ${confirmationText(view, ways)}`;
}

function openPaymentText(
    { contact }: OrderView,
    { ways }: OrderAround,
): string {
    return contact.email && ways.confirmsByMail
        ? 'Zodra je betaling binnen is, sturen we een bevestiging per e-mail. Dit duurt meestal minder dan een minuut.'
        : 'Zodra je betaling binnen is, bevestigen we je bestelling op deze pagina.';
}

function failedText({ heldUntil }: OrderView): string {
    const unpaid =
        'Je bestelling is nog niet betaald en wordt niet klaargemaakt.';
    return heldUntil === null
        ? unpaid
        : `${unpaid} We houden je afhaalmoment vast tot ${timeOf(new Date(heldUntil))}.`;
}

function goneText({ possible }: OrderView): string {
    const gone = possible.pay.possible
        ? undefined
        : GONE[possible.pay.reason.code];
    return `Betalen kan niet: ${gone ?? DISH} niet meer beschikbaar. Bestel opnieuw.`;
}

function readyText(view: OrderView): string {
    const ready =
        'Goed nieuws: je bestelling staat klaar om opgehaald te worden. We zien je graag in de winkel.';
    return isToPayInShop(view) ? `${ready} ${payInShopText(view)}` : ready;
}

function notPickedUpText(
    _view: OrderView,
    { phone }: OrderAround,
): string {
    return `Je hebt deze bestelling niet opgehaald. Bel ons op ${phone} als je vragen hebt.`;
}

const TEXTS: Readonly<
    Record<OrderRow, (view: OrderView, around: OrderAround) => string>
> = {
    [OrderRow.PaymentBeingMade]: () =>
        'We maken je betaling klaar. Dit duurt een paar seconden.',
    [OrderRow.PaymentOpen]: openPaymentText,
    [OrderRow.PaymentFailed]: failedText,
    [OrderRow.ExpiredStillFree]: () =>
        'Je afhaalmoment wordt niet meer vastgehouden, maar is nog vrij.',
    [OrderRow.ExpiredTimeOver]: (_view, { phone }) =>
        `Betalen kan niet: je afhaalmoment is voorbij. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op ${phone}.`,
    [OrderRow.ExpiredTimeGone]: (_view, { phone }) =>
        `Betalen kan niet: je afhaalmoment is niet beschikbaar. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op ${phone}.`,
    [OrderRow.ExpiredPartsGone]: goneText,
    [OrderRow.ExpiredBankChecks]: (_view, { phone }) =>
        `Je afhaalmoment is voorbij en je betaling is niet bevestigd. Is er geld afgeschreven? Bel ons op ${phone}. Zo niet, bestel dan opnieuw.`,
    [OrderRow.ReceivedPaid]: receivedText,
    [OrderRow.ReceivedNothingToPay]: receivedText,
    [OrderRow.ReceivedToPayInShop]: (view, around) =>
        `${receivedText(view, around)} ${payInShopText(view)}`,
    [OrderRow.PaidAfterTime]: (_view, { phone }) =>
        `Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op ${phone}, dan spreken we een nieuw moment af.`,
    [OrderRow.PaidWhenFull]: (_view, { phone }) =>
        `Je betaling is binnen, maar je afhaalmoment was intussen vol. We bellen je voor een ander moment. Wil je liever je geld terug? Bel ons op ${phone}.`,
    [OrderRow.Preparing]: () => 'We zijn je bestelling aan het klaarmaken.',
    [OrderRow.Ready]: readyText,
    [OrderRow.PickedUp]: () => 'Eet smakelijk!',
    [OrderRow.NotPickedUpPaid]: notPickedUpText,
    [OrderRow.NotPickedUpUnpaid]: notPickedUpText,
    [OrderRow.CancelRequested]: (_view, { phone }) =>
        `Deze bestelling wordt niet klaargemaakt. We regelen de terugbetaling. Vragen? Bel ons op ${phone}.`,
    [OrderRow.CancelledUnpaid]: () =>
        'Deze bestelling wordt niet klaargemaakt. Je kunt dezelfde bestelling met één klik opnieuw plaatsen.',
    [OrderRow.CancelledMoneyOnItsWay]: (view) =>
        `Deze bestelling wordt niet klaargemaakt. Je krijgt ${amountText(refundSums(view).left)} terug. Dat staat meestal binnen een paar werkdagen op je rekening.`,
    [OrderRow.CancelledMoneyBack]: () =>
        'Het bedrag van deze bestelling is terugbetaald.',
    [OrderRow.CancelledRefundFailed]: (_view, { phone }) =>
        `Je geld terugbetalen is nog niet gelukt. Wij zijn ermee bezig. Vragen? Bel ons op ${phone}.`,
};

function buttonIf(
    isShown: boolean,
    action: OrderAction,
    label: string,
    address: string | null = null,
): OrderButton[] {
    return isShown ? [{ action, address, label }] : [];
}

function continueButton({ lastAttempt }: OrderView): OrderButton[] {
    const address = lastAttempt?.payAddress ?? null;
    return buttonIf(
        address !== null,
        OrderAction.ContinuePaying,
        'Verder met betalen',
        address,
    );
}

function payOnlineButton({ possible }: OrderView): OrderButton[] {
    return buttonIf(
        possible.pay.possible,
        OrderAction.Pay,
        'Nu online betalen',
    );
}

function buttonsOfUnpaid(row: OrderRow, view: OrderView): OrderButton[] {
    const { possible } = view;
    const pay = buttonIf(
        possible.pay.possible,
        OrderAction.Pay,
        'Opnieuw betalen',
    );
    const otherWay = buttonIf(
        possible.otherWay.possible,
        OrderAction.OtherWay,
        'Andere betaalmethode',
    );
    const change = buttonIf(
        possible.change.possible,
        OrderAction.Change,
        'Bestelling wijzigen',
    );
    const cancel = buttonIf(
        possible.cancel.possible,
        OrderAction.Cancel,
        'Bestelling annuleren',
    );
    if (row === OrderRow.PaymentBeingMade) {
        return [...pay, ...change, ...cancel];
    }
    if (row === OrderRow.PaymentOpen) {
        return [
            ...buttonIf(true, OrderAction.Refresh, 'Pagina vernieuwen'),
            ...continueButton(view),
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
        'Opnieuw bestellen',
    );
}

function isMissed(row: OrderRow): boolean {
    return row === OrderRow.PaidAfterTime || row === OrderRow.PaidWhenFull;
}

function isPlaced(row: OrderRow): boolean {
    return (
        row >= OrderRow.ReceivedPaid && row <= OrderRow.NotPickedUpUnpaid
    );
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

function buttonsOfPlaced(row: OrderRow, view: OrderView): OrderButton[] {
    const { possible, state } = view;
    const isPaidOnlineHere =
        TO_BE_PICKED_UP.includes(state) &&
        isToPayInShop(view) &&
        !hasAttemptLine(view);
    return [
        ...(isPaidOnlineHere ? payOnlineButton(view) : []),
        ...buttonIf(
            possible.again.possible,
            OrderAction.Again,
            'Opnieuw bestellen',
        ),
        ...buttonIf(
            hasSteps(row) && !isMissed(row),
            OrderAction.Review,
            'Beoordeel ons op Google',
        ),
        ...buttonIf(
            possible.withdraw.possible,
            OrderAction.Withdraw,
            'Bestelling herroepen',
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

function attemptLines(view: OrderView): OrderExtraLine[] {
    if (!hasAttemptLine(view) || view.lastAttempt === null) {
        return [];
    }
    return ATTEMPTS_FAILED.includes(view.lastAttempt.state)
        ? lineIf(
              true,
              OrderExtra.OnlineFailed,
              `Online betalen is niet gelukt. Je betaalt ${amountText(view.openCents)} bij het afhalen, of probeer het opnieuw.`,
              payOnlineButton(view),
          )
        : lineIf(
              true,
              OrderExtra.OnlineOpen,
              'Je online betaling loopt nog. Lukt het niet, dan betaal je bij het afhalen.',
              continueButton(view),
          );
}

export function differenceText(view: OrderView): string | null {
    const { openCents, payState, state } = view;
    return openCents > 0 &&
        TO_BE_PICKED_UP.includes(state) &&
        payState !== PayState.ChargedBack &&
        !isToPayInShop(view)
        ? `Nog te betalen: ${amountText(openCents)}`
        : null;
}

function moneyLines(view: OrderView, phone: string): OrderExtraLine[] {
    const { chargeback, possible, returnedCents, returningCents } = view;
    const difference = differenceText(view);
    return [
        ...lineIf(
            difference !== null,
            OrderExtra.Difference,
            `${difference}. Je kunt dit ook betalen bij het afhalen.`,
            buttonIf(possible.pay.possible, OrderAction.Pay, 'Nu betalen'),
        ),
        ...lineIf(
            returnedCents > 0,
            OrderExtra.PaidTwice,
            `Je hebt ${amountText(returnedCents)} te veel betaald. We hebben dit teruggestuurd.`,
        ),
        ...lineIf(
            returningCents > 0,
            OrderExtra.PaidTwiceStillOwed,
            `Je hebt ${amountText(returningCents)} te veel betaald. Je krijgt dit nog van ons terug.`,
        ),
        ...lineIf(
            chargeback !== null,
            OrderExtra.Chargeback,
            `Je bank heeft je betaling teruggehaald. Bel ons op ${phone}.`,
        ),
    ];
}

function pointsLines(
    row: OrderRow,
    { account, points }: OrderView,
    { isSignedIn, pointsAreOn }: OrderAround,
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
            `Je spaart ${pointsText(expected)} zodra deze bestelling is opgehaald.`,
        ),
        ...lineIf(
            earned > 0,
            OrderExtra.PointsEarned,
            `Je hebt ${pointsText(earned)} gespaard met deze bestelling.`,
        ),
        ...lineIf(
            takenOff > 0,
            OrderExtra.PointsTakenOff,
            takenOff === 1
                ? '1 gespaarde Mino Punt van deze bestelling is teruggedraaid.'
                : `${takenOff} gespaarde Mino Punten van deze bestelling zijn teruggedraaid.`,
        ),
        ...lineIf(
            givenBack > 0,
            OrderExtra.PointsGivenBack,
            givenBack === 1
                ? '1 ingewisselde Mino Punt is teruggeboekt.'
                : `${givenBack} ingewisselde Mino Punten zijn teruggeboekt.`,
        ),
        ...lineIf(
            isPlaced(row) && !account && !isSignedIn && pointsAreOn,
            OrderExtra.PointsInvitation,
            'Met een account spaar je Mino Punten bij elke bestelling.',
            buttonIf(
                true,
                OrderAction.SignIn,
                'Inloggen of account aanmaken',
            ),
        ),
    ];
}

function stepsOf({ placedAt, state }: OrderView): OrderStep[] {
    const reached = STEPS.findIndex((step) => step.state === state);
    return STEPS.map(({ drawing, label }, place) => ({
        drawing,
        isCurrent: place === reached,
        isDone: place < reached,
        label,
        moment: place === 0 ? placedAt : null,
    }));
}

function laterTextOf(
    row: OrderRow,
    { lastAttempt, placedAt }: OrderView,
): LaterText | null {
    return row === OrderRow.PaymentBeingMade
        ? {
              afterSeconds: START_SECONDS,
              since: lastAttempt?.startedAt ?? placedAt,
              text: 'Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.',
          }
        : null;
}

export function orderState(
    view: OrderView,
    around: OrderAround,
): OrderStateView {
    const row = ROW_OF[view.state](view);
    const isSure = isPlaced(row) && !isMissed(row);
    return {
        buttons: [
            ...(row < OrderRow.ReceivedPaid
                ? buttonsOfUnpaid(row, view)
                : buttonsOfPlaced(row, view)),
            ...buttonIf(true, OrderAction.Contact, 'Contact'),
        ],
        drawing: isSure ? DrawingName.FilledBag : DrawingName.Clock,
        extras: [
            ...lineIf(
                view.pickupChanged && TO_BE_PICKED_UP.includes(view.state),
                OrderExtra.TimeChanged,
                'Je afhaalmoment is gewijzigd.',
            ),
            ...lineIf(
                view.withdrawalAskedAt !== null,
                OrderExtra.WithdrawalAsked,
                'We hebben je verzoek om deze bestelling te herroepen ontvangen.',
            ),
            ...attemptLines(view),
            ...moneyLines(view, around.phone),
            ...pointsLines(row, view, around),
        ],
        laterText: laterTextOf(row, view),
        momentLabel: isSure ? 'Afhaalmoment' : 'Gekozen afhaalmoment',
        row,
        steps: hasSteps(row) ? stepsOf(view) : [],
        text: TEXTS[row](view, around),
        title: TITLES[row],
        tone: isSure ? OrderTone.Dark : OrderTone.Sand,
    };
}
