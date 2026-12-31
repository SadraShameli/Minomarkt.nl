import { amountText } from '@minomarkt/shared/amounts';
import type {
    HistoryEntry,
    OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import {
    AttentionKind,
    CancelCause,
    HistoryKind,
    JobState,
    LatePayment,
    OrderState,
    PaymentState,
    RefundState,
} from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { shortPickupText } from './dutch.ts';
import { ORDER_STATE_NAMES, POINTS_BOOKING_NAMES } from './names.ts';

type Attention = OrderForStaff['attention'][number];

export type KnownEntry = Exclude<
    HistoryEntry,
    { kind: typeof HistoryKind.Message }
>;

export const PRINT_TEXTS: Readonly<Record<JobState, string>> = {
    [JobState.Held]: 'Bon staat stil',
    [JobState.Queued]: 'Bon wacht op de printer',
    [JobState.Claimed]: 'Bon ligt bij de printer',
    [JobState.Submitting]: 'Bon gaat naar de printer',
    [JobState.Submitted]: 'Bon afgedrukt',
    [JobState.Failed]: 'Bon niet afgedrukt',
    [JobState.Uncertain]: 'Niet zeker of de bon is afgedrukt',
    [JobState.Cancelled]: 'Afdrukken geannuleerd',
};

const CANCEL_TEXTS = {
    [CancelCause.Changed]: 'De klant heeft het winkelmandje opnieuw geopend.',
    [CancelCause.Customer]: 'Geannuleerd door de klant.',
    [CancelCause.Staff]: 'Geannuleerd door de winkel.',
    [CancelCause.Unpaid]: 'Niet op tijd betaald.',
    [CancelCause.Refunded]: 'Volledig terugbetaald.',
} as const satisfies Readonly<Record<CancelCause, string>>;

export function cancellationText({
    cancelCause,
    cancelReason,
    state,
}: Pick<OrderForStaff, 'cancelCause' | 'cancelReason' | 'state'>): string {
    if (state === OrderState.PaymentExpired) {
        return CANCEL_TEXTS[CancelCause.Unpaid];
    }
    if (
        state !== OrderState.Cancelled &&
        state !== OrderState.CancelRequested
    ) {
        return '';
    }
    const cause = cancelCause ? CANCEL_TEXTS[cancelCause] : '';
    return [cause, cancelReason].filter(Boolean).join(' ');
}

export const PAYMENT_TEXTS: Readonly<Record<PaymentState, string>> = {
    [PaymentState.Creating]: 'Betaling gestart',
    [PaymentState.Open]: 'Betaling gestart',
    [PaymentState.Pending]: 'Betaling in behandeling',
    [PaymentState.Paid]: 'Betaald',
    [PaymentState.Canceled]: 'Betaling geannuleerd',
    [PaymentState.Expired]: 'Betaling verlopen',
    [PaymentState.Failed]: 'Betaling mislukt',
    [PaymentState.Replaced]: 'Betaling vervangen door een nieuwe',
};

export const REFUND_TEXTS: Readonly<Record<RefundState, string>> = {
    [RefundState.Requested]: 'Terugbetaling aangevraagd',
    [RefundState.Waiting]: 'Terugbetaling wacht bij Mollie',
    [RefundState.AtMollie]: 'Terugbetaling onderweg',
    [RefundState.Done]: 'Terugbetaald',
    [RefundState.Failed]: 'Terugbetaling mislukt',
};

const ACTION_TEXTS: Readonly<Partial<Record<StaffAction, string>>> = {
    [StaffAction.OrderCancel]: 'Annuleren',
    [StaffAction.OrderChange]: 'Bestelling wijzigen',
    [StaffAction.OrderDelay]: 'Later zetten',
    [StaffAction.OrderMove]: 'Verzetten',
    [StaffAction.OrderRefund]: 'Terugbetalen',
    [StaffAction.OrderStep]: 'Status wijzigen',
};

const RESULT_TEXTS: Readonly<Record<ActionResult, string>> = {
    [ActionResult.Cancelled]: 'geannuleerd',
    [ActionResult.Done]: 'gedaan',
    [ActionResult.Expired]: 'verlopen',
    [ActionResult.Failed]: 'mislukt',
    [ActionResult.Refused]: 'geweigerd',
};

export function attentionText(
    { amountCents, kind, points }: Attention,
    { late, refunds, state }: Pick<OrderForStaff, 'late' | 'refunds' | 'state'>,
): string | null {
    const amount =
        amountCents === null ? 'Een bedrag' : amountText(amountCents);
    switch (kind) {
        case AttentionKind.CallCustomer: {
            return 'Bel de klant: een sms is niet aangekomen.';
        }
        case AttentionKind.Chargeback: {
            return `${amount} is teruggehaald door de bank van de klant.`;
        }
        case AttentionKind.LatePayment: {
            return late === LatePayment.Over
                ? 'Te laat betaald: de afhaaltijd kan niet meer. Bel de klant voor een nieuwe tijd.'
                : 'Te laat betaald: de afhaaltijd is vol. Maak de bestelling toch, of bel de klant.';
        }
        case AttentionKind.MoneyBack: {
            return state === OrderState.Cancelled
                ? `${amount} kwam terug van de bank, maar de bestelling is geannuleerd. Betaal het terug aan de klant.`
                : `${amount} kwam terug van de bank voor een gerecht dat van de bestelling is gehaald. Betaal het terug aan de klant.`;
        }
        case AttentionKind.OverTheLimit: {
            return 'Deze bestelling staat op een volle afhaaltijd.';
        }
        case AttentionKind.PaidOnlineAfterAll: {
            return 'Online betaald. Laat de klant niet nog een keer betalen, ook niet als er contant op de bon staat.';
        }
        case AttentionKind.PaymentNotBooked: {
            return `${amount} kwam binnen en past niet vanzelf. Controleer de betaling bij Mollie.`;
        }
        case AttentionKind.PointsShort: {
            return points === null
                ? 'De klant had te weinig punten.'
                : `De klant kwam ${points} punten tekort.`;
        }
        case AttentionKind.RefundFailed: {
            const reason = refunds.findLast(
                ({ state }) => state === RefundState.Failed,
            )?.reason;
            return `${amount} terugbetalen is mislukt.${reason ? ` ${reason}` : ''}`;
        }
        case AttentionKind.RefundWaiting: {
            return `${amount} terugbetalen loopt nog.`;
        }
        case AttentionKind.StockShort: {
            return 'Er is te weinig voorraad voor deze bestelling.';
        }
        case AttentionKind.WelcomeTwice: {
            return null;
        }
    }
}

function signed(points: number): string {
    return points > 0 ? `+${points}` : `${points}`;
}

export function historyText(entry: KnownEntry): string {
    switch (entry.kind) {
        case HistoryKind.Action: {
            return `${ACTION_TEXTS[entry.action] ?? 'Actie'} ${RESULT_TEXTS[entry.result]}`;
        }
        case HistoryKind.Change: {
            return `Gewijzigd van ${amountText(entry.oldCents)} naar ${amountText(entry.newCents)}`;
        }
        case HistoryKind.Chargeback: {
            return `${amountText(entry.amountCents)} ${entry.reversed ? 'teruggekregen van' : 'teruggehaald door'} de bank`;
        }
        case HistoryKind.Coupon: {
            return `Kortingscode ${entry.code} ${entry.givenBack ? 'teruggegeven' : 'gebruikt'}`;
        }
        case HistoryKind.Move: {
            return `Verzet naar ${shortPickupText(entry.to)}`;
        }
        case HistoryKind.Note: {
            return entry.text;
        }
        case HistoryKind.Payment: {
            return `${PAYMENT_TEXTS[entry.state]}: ${amountText(entry.amountCents)}`;
        }
        case HistoryKind.Points: {
            return `${POINTS_BOOKING_NAMES[entry.pointsKind]}: ${signed(entry.points)}`;
        }
        case HistoryKind.Print: {
            return PRINT_TEXTS[entry.state];
        }
        case HistoryKind.Refund: {
            return `${REFUND_TEXTS[entry.state]}: ${amountText(entry.amountCents)}`;
        }
        case HistoryKind.State: {
            return ORDER_STATE_NAMES[entry.to];
        }
    }
}
