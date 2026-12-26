import { CHAT_MESSAGES, MESSAGES } from '@minomarkt/emails';
import { bold, italic, type Line } from '@minomarkt/emails/chat/markup';
import { shortMomentText, Sign } from '@minomarkt/emails/chat/texts';
import {
    amountText,
    pickupText,
    shortPickupText,
} from '@minomarkt/emails/lib/dutch';
import {
    ORDER_STATE_NAMES,
    PAY_METHOD_NAMES,
    POINTS_BOOKING_NAMES,
    SOURCE_NAMES,
} from '@minomarkt/emails/lib/names';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type {
    HistoryEntry,
    OrderForStaff,
} from '@minomarkt/shared/shapes/order';
import {
    AttentionKind,
    HistoryKind,
    JobState,
    LatePayment,
    PaymentState,
    RefundState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

const MOST_DISHES = 25;
const LONGEST_NOTE = 300;
const SHOWN_ACTIVITY = 3;
const BETWEEN = ' · ';

type Attention = OrderForStaff['attention'][number];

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

const PAYMENT_TEXTS: Readonly<Record<PaymentState, string>> = {
    [PaymentState.Creating]: 'Betaling gestart',
    [PaymentState.Open]: 'Betaling gestart',
    [PaymentState.Pending]: 'Betaling in behandeling',
    [PaymentState.Paid]: 'Betaald',
    [PaymentState.Canceled]: 'Betaling geannuleerd',
    [PaymentState.Expired]: 'Betaling verlopen',
    [PaymentState.Failed]: 'Betaling mislukt',
    [PaymentState.Replaced]: 'Betaling vervangen door een nieuwe',
};

const REFUND_TEXTS: Readonly<Record<RefundState, string>> = {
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

function join(...parts: readonly (string | null)[]): string {
    return parts.filter((part) => part).join(BETWEEN);
}

function shorten(text: string): string {
    const signs = [...text];
    return signs.length > LONGEST_NOTE
        ? `${signs.slice(0, LONGEST_NOTE - 1).join('')}…`
        : text;
}

export function timingLines({
    pickup,
    placedAt,
}: Pick<OrderForStaff, 'pickup' | 'placedAt'>): Line[] {
    return [
        [
            `${Sign.Time} `,
            bold(
                pickup === null
                    ? 'Geen afhaaltijd bekend'
                    : `Afhalen op ${pickupText(pickup)}`,
            ),
        ],
        `Besteld op ${shortMomentText(placedAt)}`,
    ];
}

export function dishLines(
    { lines }: Pick<OrderForStaff, 'lines'>,
    withChoices: boolean,
): Line[] {
    const shown = lines.slice(0, MOST_DISHES).flatMap((line): Line[] => {
        const { choices, name, pieces, refundedPieces } = line;
        const back =
            refundedPieces > 0 ? ` (${refundedPieces} terugbetaald)` : '';
        const answers = choices.map(choiceText).join(', ');
        return [
            [bold(`${pieces}×`), ` ${name}${back}`],
            ...(withChoices && answers !== ''
                ? [['    ', italic(answers)]]
                : []),
        ];
    });
    const hidden = lines.length - MOST_DISHES;
    return hidden > 0
        ? [
              ...shown,
              [
                  italic(
                      hidden === 1
                          ? 'Bekijk het overige gerecht in het dashboard.'
                          : `Bekijk de overige ${hidden} in het dashboard.`,
                  ),
              ],
          ]
        : shown;
}

export function allergenLines({
    allergensToAvoid,
}: Pick<OrderForStaff, 'allergensToAvoid'>): Line[] {
    const names = allergensToAvoid.map(({ name }) => name.toLowerCase());
    return names.length === 0
        ? []
        : [[`${Sign.Warning} `, bold(`Vermijdt: ${names.join(', ')}`)]];
}

export function customerNoteLines({
    notes,
}: Pick<OrderForStaff, 'notes'>): Line[] {
    return notes
        .filter(({ fromCustomer, text }) => fromCustomer && text !== '')
        .map(({ text }) => [`${Sign.Note} `, bold(shorten(text))]);
}

export function shopNoteLines({
    notes,
}: Pick<OrderForStaff, 'notes'>): Line[] {
    return notes
        .filter(
            ({ fromCustomer, person, visibleToCustomer }) =>
                person === null && !fromCustomer && !visibleToCustomer,
        )
        .map(({ text }) => `${Sign.Note} ${text}`);
}

export function moneyLine({
    amounts,
    method,
    paidCents,
    toCollectCents,
    way,
}: Pick<
    OrderForStaff,
    'amounts' | 'method' | 'paidCents' | 'toCollectCents' | 'way'
>): Line {
    const total = `${Sign.Money} ${amountText(amounts.total.netCents)}${BETWEEN}`;
    if (toCollectCents > 0) {
        return [
            total,
            bold(
                paidCents > 0
                    ? `De klant betaalt nog ${amountText(toCollectCents)} bij het afhalen`
                    : 'De klant betaalt bij het afhalen',
            ),
        ];
    }
    if (paidCents === 0) {
        return [total, 'Nog niet betaald'];
    }
    const name =
        method !== null
            ? PAY_METHOD_NAMES[method]
            : way === WayToPay.Cash
              ? 'contant'
              : 'online';
    return [total, `Betaald via ${name}`];
}

export function contactLine({
    contact: { firstName, lastName, phone },
}: Pick<OrderForStaff, 'contact'>): Line {
    return join(`${firstName} ${lastName}`.trim(), phone);
}

export function extraLines({
    collector,
    method,
    origin,
    way,
}: Pick<
    OrderForStaff,
    'collector' | 'method' | 'origin' | 'way'
>): Line[] {
    const name =
        method === null
            ? way === WayToPay.Cash
                ? PAY_METHOD_NAMES[WayToPay.Cash]
                : 'Online'
            : PAY_METHOD_NAMES[method];
    return [
        ...(collector === null
            ? []
            : [`Afhaler: ${join(collector.name, collector.phone)}`]),
        `Betaalmethode: ${name}`,
        `Besteld via ${SOURCE_NAMES[origin.source]}`,
    ];
}

function attentionText(
    { amountCents, kind, points }: Attention,
    { late, refunds }: OrderForStaff,
): string | null {
    const amount = amountCents === null ? 'Een bedrag' : amountText(amountCents);
    switch (kind) {
        case AttentionKind.CallCustomer:
            return 'Bel de klant: een sms is niet aangekomen.';
        case AttentionKind.Chargeback:
            return `${amount} is teruggehaald door de bank van de klant.`;
        case AttentionKind.LatePayment:
            return late === LatePayment.Over
                ? 'Te laat betaald: de afhaaltijd kan niet meer. Bel de klant voor een nieuwe tijd.'
                : 'Te laat betaald: de afhaaltijd is vol. Maak de bestelling toch, of bel de klant.';
        case AttentionKind.OverTheLimit:
            return 'Deze bestelling staat op een volle afhaaltijd.';
        case AttentionKind.PaidOnlineAfterAll:
            return 'Online betaald. Laat de klant niet nog een keer betalen, ook niet als er contant op de bon staat.';
        case AttentionKind.PaymentNotBooked:
            return `${amount} kwam binnen en past niet vanzelf. Controleer de betaling bij Mollie.`;
        case AttentionKind.PointsShort:
            return points === null
                ? 'De klant had te weinig punten.'
                : `De klant kwam ${points} punten tekort.`;
        case AttentionKind.RefundFailed: {
            const reason = refunds.findLast(
                ({ state }) => state === RefundState.Failed,
            )?.reason;
            return `${amount} terugbetalen is mislukt.${reason ? ` ${reason}` : ''}`;
        }
        case AttentionKind.RefundWaiting:
            return `${amount} terugbetalen loopt nog.`;
        case AttentionKind.StockShort:
            return 'Er is te weinig voorraad voor deze bestelling.';
        case AttentionKind.WelcomeTwice:
            return null;
    }
}

export function attentionLines(order: OrderForStaff): Line[] {
    return order.attention.flatMap((attention) => {
        const text = attentionText(attention, order);
        return text === null ? [] : [[`${Sign.Warning} `, bold(text)]];
    });
}

function signed(points: number): string {
    return points > 0 ? `+${points}` : `${points}`;
}

function messageName(
    entry: Extract<HistoryEntry, { kind: typeof HistoryKind.Message }>,
): string {
    const all = [...MESSAGES.entries, ...CHAT_MESSAGES.entries];
    return (
        all.find(({ kind }) => kind === entry.message)?.label ?? 'Bericht'
    );
}

export function historyText(entry: HistoryEntry): string {
    switch (entry.kind) {
        case HistoryKind.Action:
            return `${ACTION_TEXTS[entry.action] ?? 'Actie'} ${RESULT_TEXTS[entry.result]}`;
        case HistoryKind.Change:
            return `Gewijzigd van ${amountText(entry.oldCents)} naar ${amountText(entry.newCents)}`;
        case HistoryKind.Chargeback:
            return `${amountText(entry.amountCents)} ${entry.reversed ? 'teruggekregen van' : 'teruggehaald door'} de bank`;
        case HistoryKind.Coupon:
            return `Kortingscode ${entry.code} ${entry.givenBack ? 'teruggegeven' : 'gebruikt'}`;
        case HistoryKind.Message:
            return `Bericht: ${messageName(entry)}`;
        case HistoryKind.Move:
            return `Verzet naar ${shortPickupText(entry.to)}`;
        case HistoryKind.Note:
            return shorten(entry.text);
        case HistoryKind.Payment:
            return `${PAYMENT_TEXTS[entry.state]}: ${amountText(entry.amountCents)}`;
        case HistoryKind.Points:
            return `${POINTS_BOOKING_NAMES[entry.pointsKind]}: ${signed(entry.points)}`;
        case HistoryKind.Print:
            return PRINT_TEXTS[entry.state];
        case HistoryKind.Refund:
            return `${REFUND_TEXTS[entry.state]}: ${amountText(entry.amountCents)}`;
        case HistoryKind.State:
            return ORDER_STATE_NAMES[entry.to];
    }
}

export function activityLines({
    history,
}: Pick<OrderForStaff, 'history'>): Line[] {
    return history
        .slice(0, SHOWN_ACTIVITY)
        .map((entry) =>
            join(
                shortMomentText(entry.at),
                historyText(entry),
                entry.person?.name ?? null,
            ),
        );
}
