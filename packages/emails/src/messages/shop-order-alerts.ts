import type { PresentState } from '@minomarkt/emails/define';
import { defineAlertMail, toOrder } from '@minomarkt/emails/layout/alert-mail';
import {
    dueText,
    type DueValues,
    paymentCheckText,
} from '@minomarkt/emails/lib/alert-texts';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { pickupText } from '@minomarkt/emails/lib/dutch';
import { SMS_FAULT_TEXTS } from '@minomarkt/emails/lib/names';
import { always, whileOrderIs } from '@minomarkt/emails/lib/useful';
import { amountText } from '@minomarkt/shared/amounts';
import { dayText, momentText } from '@minomarkt/shared/format';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import * as z from 'zod';

function isStillDue(values: DueValues, present: PresentState): boolean {
    return values.alert === AlertKind.OrderDue
        ? whileOrderIs(OrderState.Received, OrderState.Preparing)(
              values,
              present,
          )
        : whileOrderIs(...TO_BE_PICKED_UP)(values, present);
}

export const shopOrderDue = defineAlertMail({
    kind: MessageKind.ShopOrderDue,
    label: 'Bestelling bijna of te laat',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.OrderDue],
        ALERT_VALUES[AlertKind.OrderOverdue],
    ]),
    content: (values, shop) => ({
        ...dueText(values),
        button: toOrder(values.orderId, shop),
        facts: [{ label: 'Afhaalmoment', value: pickupText(values.pickup) }],
    }),
    isStillUseful: isStillDue,
});

export const shopRefundFailed = defineAlertMail({
    kind: MessageKind.ShopRefundFailed,
    label: 'Terugbetaling mislukt',
    values: ALERT_VALUES[AlertKind.RefundFailed],
    content: (
        { amountCents, cancelRequested, number, orderId, reason },
        shop,
    ) => ({
        button: toOrder(
            orderId,
            shop,
            'Bestelling bekijken en handmatig terugbetalen',
        ),
        facts: [
            { label: 'Bedrag', value: amountText(amountCents) },
            { label: 'Fout', value: reason },
        ],
        paragraphs: [
            `De terugbetaling van ${amountText(amountCents)} voor bestelling #${number} is niet gelukt. Controleer de bestelling en betaal het bedrag zo nodig zelf terug.`,
            ...(cancelRequested
                ? ['De bestelling wacht op annulering tot het geld terug is.']
                : []),
        ],
        subject: `Terugbetaling mislukt: bestelling #${number} (${reason})`,
        title: 'Terugbetaling mislukt',
    }),
    isStillUseful: always,
});

export const shopPaymentOutside = defineAlertMail({
    kind: MessageKind.ShopPaymentOutside,
    label: 'Geld teruggehaald of terugbetaald buiten het dashboard',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.Chargeback],
        ALERT_VALUES[AlertKind.OutsideRefund],
    ]),
    content: (values, shop) => {
        const { alert, amountCents, day, number, orderId } = values;
        const frame = {
            button: toOrder(orderId, shop),
            facts: [
                { label: 'Bedrag', value: amountText(amountCents) },
                { label: 'Datum', value: dayText(day) },
            ],
        };
        if (alert === AlertKind.Chargeback && values.mustGoBack) {
            return {
                ...frame,
                button: { ...frame.button, text: 'Bekijken en terugbetalen' },
                paragraphs: [
                    `De bank gaf ${amountText(amountCents)} terug aan de winkel voor bestelling #${number}, maar die bestelling is al geannuleerd.`,
                    'Betaal het bedrag in het dashboard terug aan de klant.',
                ],
                title: `Betaal bestelling #${number} terug`,
            };
        }
        const isTakenBack = alert === AlertKind.Chargeback;
        return {
            ...frame,
            paragraphs: [
                `Bij Mollie is ${amountText(amountCents)} ${
                    isTakenBack ? 'teruggehaald' : 'terugbetaald'
                } voor bestelling #${number}, buiten het dashboard om. De bestelling houdt haar status.`,
                'Dit bedrag kun je niet nog een keer terugbetalen.',
            ],
            title: isTakenBack
                ? `Betaling van bestelling #${number} teruggehaald`
                : `Bestelling #${number} terugbetaald bij Mollie`,
        };
    },
    isStillUseful: always,
});

export const shopPaymentLate = defineAlertMail({
    kind: MessageKind.ShopPaymentLate,
    label: 'Betaling te laat binnen',
    values: ALERT_VALUES[AlertKind.LatePayment],
    content: ({ amountCents, late, number, orderId }, shop) => ({
        button: toOrder(orderId, shop),
        facts: [{ label: 'Bedrag', value: amountText(amountCents) }],
        paragraphs: [
            `Er kwam een betaling binnen voor bestelling #${number} die niet vanzelf past.`,
            late === LatePayment.Full
                ? 'Het afhaalmoment is vol. Maak de bestelling toch, of bel de klant voor een ander moment.'
                : 'Het afhaalmoment kan niet meer. Bel de klant voor een nieuw moment.',
        ],
        title: `Late betaling voor bestelling #${number}`,
    }),
    isStillUseful: always,
});

export const shopPaymentCheck = defineAlertMail({
    kind: MessageKind.ShopPaymentCheck,
    label: 'Betaling controleren',
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.PaidOnlineAfterAll],
        ALERT_VALUES[AlertKind.PaymentSentBack],
        ALERT_VALUES[AlertKind.PaymentCheck],
    ]),
    content: (values, shop) => ({
        ...paymentCheckText(values),
        button: toOrder(values.orderId, shop),
    }),
    isStillUseful: always,
});

export const shopWelcomeTwice = defineAlertMail({
    kind: MessageKind.ShopWelcomeTwice,
    label: 'Welkomstkorting een tweede keer gebruikt',
    values: ALERT_VALUES[AlertKind.WelcomeTwice],
    content: ({ earlierNumber, number, orderId }, shop) => ({
        button: toOrder(orderId, shop),
        paragraphs: [
            `Deze klant heeft ook betaald voor bestelling #${earlierNumber}.`,
            'Er is niets geannuleerd. Beslis zelf of je de korting laat staan.',
        ],
        title: `Welkomstkorting op een extra bestelling: #${number}`,
    }),
    isStillUseful: always,
});

export const shopWithdrawal = defineAlertMail({
    kind: MessageKind.ShopWithdrawal,
    label: 'Annulering aangevraagd',
    values: ALERT_VALUES[AlertKind.Withdrawal],
    content: (
        { askedAt, email, name, number, orderId, periodOver, placedAt },
        shop,
    ) => ({
        button: toOrder(orderId, shop),
        facts: [
            { label: 'Bestelling', value: `#${number}` },
            { label: 'Naam', value: name },
            ...(email ? [{ label: 'E-mail', value: email }] : []),
            { label: 'Geplaatst op', value: momentText(placedAt) },
            { label: 'Aangevraagd op', value: momentText(askedAt) },
        ],
        paragraphs: [
            'Een klant wil een bestelling herroepen.',
            'Het verzoek is aan een bestelling gekoppeld. Er staat een notitie bij die bestelling.',
            ...(periodOver ? ['Let op: de bedenktijd is voorbij.'] : []),
        ],
        title: `Annulering aangevraagd voor bestelling #${number}`,
    }),
    isStillUseful: always,
});

export const shopSmsFailed = defineAlertMail({
    kind: MessageKind.ShopSmsFailed,
    label: 'Sms niet verstuurd',
    values: ALERT_VALUES[AlertKind.SmsFailed],
    content: ({ fault, message, number, orderId, phone }, shop) => ({
        button: toOrder(orderId, shop),
        facts: [
            { label: 'Sms', value: message },
            { label: 'Telefoon', value: phone },
            { label: 'Reden', value: SMS_FAULT_TEXTS[fault] },
        ],
        paragraphs: [
            `De klant van bestelling #${number} heeft geen sms gekregen. Bel de klant.`,
        ],
        title: `Bel de klant van bestelling #${number}`,
    }),
    isStillUseful: always,
});
