import * as z from 'zod';

import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { PresentState, ShopDetails } from '../../define.ts';
import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import {
    type AlertText,
    setupText,
    type SetupValues,
    telegramText,
} from '../../lib/alert-texts.ts';
import {
    ALERT_VALUES,
    type AlertValues,
    SentBackCause,
} from '../../lib/alerts.ts';
import { amountText, dayText, pickupText } from '../../lib/dutch.ts';
import {
    PAY_METHOD_NAMES,
    POINTS_BOOKING_NAMES,
    SMS_FAULT_TEXTS,
} from '../../lib/names.ts';
import { always, IN_THE_KITCHEN, whileOrderIs } from '../../lib/useful.ts';

type DueValues = AlertValues<
    typeof AlertKind.OrderDue | typeof AlertKind.OrderOverdue
>;

type CheckValues = AlertValues<
    | typeof AlertKind.PaidOnlineAfterAll
    | typeof AlertKind.PaymentSentBack
    | typeof AlertKind.PaymentCheck
>;

function dueText({ alert, minutes, number, state }: DueValues): AlertText {
    if (alert === AlertKind.OrderDue) {
        return {
            title: `Maak bestelling #${number} klaar`,
            paragraphs: [`De klant kan over ${minutes} minuten afhalen.`],
        };
    }

    return {
        title: `Bestelling #${number} is te laat`,
        paragraphs: [
            state === OrderState.Ready
                ? `De bestelling staat klaar, maar de klant is ${minutes} minuten te laat.`
                : `De bestelling is nog niet klaar. Het afhaalmoment is ${minutes} minuten voorbij.`,
        ],
    };
}

function isStillDue(values: DueValues, present: PresentState): boolean {
    return values.alert === AlertKind.OrderDue
        ? whileOrderIs(OrderState.Received, OrderState.Preparing)(
              values,
              present,
          )
        : whileOrderIs(...IN_THE_KITCHEN)(values, present);
}

function checkText(values: CheckValues): AlertText {
    switch (values.alert) {
        case AlertKind.PaidOnlineAfterAll:
            return {
                title: `Bestelling #${values.number} is online betaald`,
                paragraphs: [
                    `Bestelling #${values.number} zou contant worden betaald, maar de klant heeft ${amountText(values.amountCents)} online betaald.`,
                    'Laat de klant niet nog een keer betalen, ook niet als er contant op de bon staat.',
                ],
            };
        case AlertKind.PaymentSentBack:
            return {
                title: `Betaling van bestelling #${values.number} teruggestuurd`,
                paragraphs: [
                    `${amountText(values.amountCents)} is vanzelf terugbetaald, omdat ${
                        values.cause === SentBackCause.PaidTwice
                            ? 'de bestelling al was betaald'
                            : 'de bestelling was geannuleerd'
                    }.`,
                    'De klant krijgt hierover bericht. Je hoeft niets te doen.',
                ],
            };
        case AlertKind.PaymentCheck:
            return {
                title: `Controleer de betaling van bestelling #${values.number}`,
                paragraphs: [
                    values.received
                        ? `Er kwam een betaling binnen voor bestelling #${values.number} die niet vanzelf past. Verwacht: ${amountText(values.expectedCents)}. Ontvangen: ${amountText(values.received.amountCents, values.received.currency)}.`
                        : `Mollie geeft geen antwoord over de betaling van ${amountText(values.expectedCents)} voor bestelling #${values.number}.`,
                    'Controleer de betaling bij Mollie.',
                ],
            };
    }
}

export const shopOrderDue = defineAlertMail({
    kind: MessageKind.ShopOrderDue,
    label: 'Bestelling bijna of te laat',
    startsOn: false,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.OrderDue],
        ALERT_VALUES[AlertKind.OrderOverdue],
    ]),
    content: (values, shop) => ({
        ...dueText(values),
        button: {
            href: inDashboard(DashboardPage.Orders, shop, values.orderId),
            text: 'Bestelling bekijken',
        },
        facts: [
            { label: 'Afhaalmoment', value: pickupText(values.pickup) },
        ],
    }),
    isStillUseful: isStillDue,
});

export const shopRefundFailed = defineAlertMail({
    kind: MessageKind.ShopRefundFailed,
    label: 'Terugbetaling mislukt',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.RefundFailed],
    content: ({ amountCents, cancelRequested, number, orderId, reason }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken en handmatig terugbetalen',
        },
        facts: [
            { label: 'Bedrag', value: amountText(amountCents) },
            { label: 'Reden', value: reason },
        ],
        paragraphs: [
            `De terugbetaling van ${amountText(amountCents)} voor bestelling #${number} is niet gelukt. Controleer de bestelling en betaal het bedrag zo nodig zelf terug.`,
            ...(cancelRequested
                ? ['De bestelling wacht op annulering tot het geld terug is.']
                : []),
        ],
        title: `Terugbetaling van bestelling #${number} mislukt`,
    }),
    isStillUseful: always,
});

export const shopPaymentOutside = defineAlertMail({
    kind: MessageKind.ShopPaymentOutside,
    label: 'Geld teruggehaald of terugbetaald buiten het dashboard',
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.Chargeback],
        ALERT_VALUES[AlertKind.OutsideRefund],
    ]),
    content: ({ alert, amountCents, day, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken',
        },
        facts: [
            { label: 'Bedrag', value: amountText(amountCents) },
            { label: 'Datum', value: dayText(day) },
        ],
        paragraphs: [
            `Bij Mollie is ${amountText(amountCents)} ${
                alert === AlertKind.Chargeback
                    ? 'teruggehaald'
                    : 'terugbetaald'
            } voor bestelling #${number}, buiten het dashboard om. De bestelling houdt haar status.`,
            'Dit bedrag kun je niet nog een keer terugbetalen.',
        ],
        title:
            alert === AlertKind.Chargeback
                ? `Betaling van bestelling #${number} teruggehaald`
                : `Bestelling #${number} terugbetaald bij Mollie`,
    }),
    isStillUseful: always,
});

export const shopPaymentLate = defineAlertMail({
    kind: MessageKind.ShopPaymentLate,
    label: 'Betaling te laat binnen',
    startsOn: false,
    values: ALERT_VALUES[AlertKind.LatePayment],
    content: ({ amountCents, late, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken',
        },
        facts: [
            { label: 'Bedrag', value: amountText(amountCents) },
        ],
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
    startsOn: false,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.PaidOnlineAfterAll],
        ALERT_VALUES[AlertKind.PaymentSentBack],
        ALERT_VALUES[AlertKind.PaymentCheck],
    ]),
    content: (values, shop) => ({
        ...checkText(values),
        button: {
            href: inDashboard(DashboardPage.Orders, shop, values.orderId),
            text: 'Bestelling bekijken',
        },
    }),
    isStillUseful: always,
});

export const shopPointsFailed = defineAlertMail({
    kind: MessageKind.ShopPointsFailed,
    label: 'Mino Punten-boeking mislukt',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PointsFailed],
    content: ({ booking, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling en puntensaldo controleren',
        },
        facts: [
            { label: 'Boeking', value: POINTS_BOOKING_NAMES[booking] },
        ],
        paragraphs: [
            `De punten van bestelling #${number} konden niet worden geboekt. Controleer de bestelling en het puntensaldo.`,
        ],
        title: `Mino Punten-boeking mislukt: bestelling #${number}`,
    }),
    isStillUseful: always,
});

export const shopPointsSkipped = defineAlertMail({
    kind: MessageKind.ShopPointsSkipped,
    label: 'Mino Punten-boeking overgeslagen',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PointsSkipped],
    content: ({ booking, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling en puntensaldo controleren',
        },
        facts: [
            { label: 'Boeking', value: POINTS_BOOKING_NAMES[booking] },
        ],
        paragraphs: [
            `De punten van bestelling #${number} konden niet worden geboekt. Controleer de bestelling en het puntensaldo.`,
        ],
        title: `Mino Punten-boeking overgeslagen: bestelling #${number}`,
    }),
    isStillUseful: always,
});

export const shopPointsShort = defineAlertMail({
    kind: MessageKind.ShopPointsShort,
    label: 'Mino Punten-saldo onvoldoende',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PointsShort],
    content: ({ available, needed, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling en puntensaldo controleren',
        },
        facts: [
            {
                label: 'Details',
                value: `nodig ${needed} punten, beschikbaar ${available} punten`,
            },
        ],
        paragraphs: [
            `De klant van bestelling #${number} heeft te weinig punten.`,
        ],
        title: `Mino Punten-saldo onvoldoende: bestelling #${number}`,
    }),
    isStillUseful: always,
});

export const shopPointsNegative = defineAlertMail({
    kind: MessageKind.ShopPointsNegative,
    label: 'Negatief Mino Punten-saldo',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PointsNegative],
    content: ({ balance, customerId, name, orderNumber }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Customers, shop, customerId),
            text: 'Klant bekijken',
        },
        facts: [
            { label: 'Klant', value: name },
            { label: 'Saldo', value: `${balance} punten` },
            ...(orderNumber
                ? [{ label: 'Bestelling', value: `#${orderNumber}` }]
                : []),
        ],
        paragraphs: [
            'Een klant heeft een saldo onder nul.',
        ],
        title: 'Negatief Mino Punten-saldo',
    }),
    isStillUseful: always,
});

export const shopWelcomeTwice = defineAlertMail({
    kind: MessageKind.ShopWelcomeTwice,
    label: 'Welkomstkorting een tweede keer gebruikt',
    startsOn: false,
    values: ALERT_VALUES[AlertKind.WelcomeTwice],
    content: ({ earlierNumber, number, orderId }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken',
        },
        paragraphs: [
            `Deze klant heeft ook betaald voor bestelling #${earlierNumber}.`,
            'Er is niets geannuleerd. Beslis zelf of je de korting laat staan.',
        ],
        title: `Welkomstkorting op een extra bestelling: #${number}`,
    }),
    isStillUseful: always,
});

export const shopEmailByHand = defineAlertMail({
    kind: MessageKind.ShopEmailByHand,
    label: 'E-mailadres handmatig terugzetten',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.EmailByHand],
    content: ({ customerId, name, oldEmail }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Customers, shop, customerId),
            text: 'Klant bekijken',
        },
        facts: [
            { label: 'Klant', value: name },
            { label: 'Oude e-mailadres', value: oldEmail },
        ],
        paragraphs: [
            'Een klant klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Doe dit zelf bij de klant.',
        ],
        title: 'E-mailadres handmatig terugzetten',
    }),
    isStillUseful: always,
});

export const shopOptOutFailed = defineAlertMail({
    kind: MessageKind.ShopOptOutFailed,
    label: 'Nieuwsbrief-afmelding verwerken',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OptOutFailed],
    content: ({ customerId, email }, shop) => ({
        button: {
            href: customerId
                ? inDashboard(DashboardPage.Customers, shop, customerId)
                : inDashboard(DashboardPage.PersonalData, shop),
            text: 'Klant bekijken',
        },
        paragraphs: [
            `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over. Haal het adres daar zelf van de lijst.`,
        ],
        title: 'Nieuwsbrief-afmelding handmatig verwerken',
    }),
    isStillUseful: always,
});

export const shopSmsFailed = defineAlertMail({
    kind: MessageKind.ShopSmsFailed,
    label: 'Sms niet verstuurd',
    startsOn: false,
    values: ALERT_VALUES[AlertKind.SmsFailed],
    content: ({ fault, message, number, orderId, phone }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken',
        },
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

export const shopPaymentWayOn = defineAlertMail({
    kind: MessageKind.ShopPaymentWayOn,
    label: 'Betaalmethode ingeschakeld',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PaymentWayOn],
    content: ({ way }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Settings, shop, SettingGroup.Ordering),
            text: 'Betaalmethoden bekijken',
        },
        paragraphs: [
            `De betaalmethode ${PAY_METHOD_NAMES[way]} is zojuist ingeschakeld. Heb jij dit niet gedaan? Log dan in en zet hem uit.`,
        ],
        title: `Betaalmethode ingeschakeld: ${PAY_METHOD_NAMES[way]}`,
    }),
    isStillUseful: always,
});

export const shopTelegram = defineAlertMail({
    kind: MessageKind.ShopTelegram,
    label: 'Telegram-bot of -groep veranderd',
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.BotRemoved],
        ALERT_VALUES[AlertKind.BotBlocked],
        ALERT_VALUES[AlertKind.BotPromoted],
        ALERT_VALUES[AlertKind.ChatRenumbered],
    ]),
    content: (values, shop) => ({
        ...telegramText(values),
        button: {
            href: inDashboard(DashboardPage.Settings, shop, SettingGroup.Telegram),
            text: 'Instellingen openen',
        },
    }),
    isStillUseful: always,
});

function setupPage(values: SetupValues, shop: ShopDetails): string {
    return values.alert === AlertKind.KeysUnreadable
        ? inDashboard(DashboardPage.Settings, shop, SettingGroup.Keys)
        : inDashboard(DashboardPage.Dishes, shop, values.dishId);
}

export const shopSetupProblem = defineAlertMail({
    kind: MessageKind.ShopSetupProblem,
    label: 'Gerecht of koppeling niet goed ingesteld',
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.DishNoVat],
        ALERT_VALUES[AlertKind.PreorderNoLimit],
        ALERT_VALUES[AlertKind.KeysUnreadable],
    ]),
    content: (values, shop) => ({
        ...setupText(values),
        button: {
            href: setupPage(values, shop),
            text: 'Open in het dashboard',
        },
    }),
    isStillUseful: always,
});
