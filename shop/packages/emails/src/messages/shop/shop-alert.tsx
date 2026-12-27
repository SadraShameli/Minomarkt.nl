import * as z from 'zod';

import { amountText } from '@minomarkt/shared/amounts';
import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { PresentState, ShopDetails } from '@minomarkt/emails/define';
import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import {
    dueText,
    type DueValues,
    paymentCheckText,
    settingsOfService,
    setupText,
    type SetupValues,
    telegramText,
} from '@minomarkt/emails/lib/alert-texts';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { dayText, pickupText } from '@minomarkt/emails/lib/dutch';
import {
    PAY_METHOD_NAMES,
    POINTS_BOOKING_NAMES,
    SMS_FAULT_TEXTS,
} from '@minomarkt/emails/lib/names';
import { always, whileOrderIs } from '@minomarkt/emails/lib/useful';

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
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.Chargeback],
        ALERT_VALUES[AlertKind.OutsideRefund],
    ]),
    content: (values, shop) => {
        const { alert, amountCents, day, number, orderId } = values;
        const frame = {
            button: {
                href: inDashboard(DashboardPage.Orders, shop, orderId),
                text: 'Bestelling bekijken',
            },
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
        ...paymentCheckText(values),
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
    content: (values, shop) => ({
        facts: [
            {
                label: 'Boeking',
                value: POINTS_BOOKING_NAMES[values.booking],
            },
        ],
        ...('number' in values
            ? {
                  button: {
                      href: inDashboard(
                          DashboardPage.Orders,
                          shop,
                          values.orderId,
                      ),
                      text: 'Bestelling en puntensaldo controleren',
                  },
                  paragraphs: [
                      `De punten van bestelling #${values.number} konden niet worden geboekt. Controleer de bestelling en het puntensaldo.`,
                  ],
                  subject: `Mino Punten-boeking mislukt: bestelling #${values.number}`,
                  title: 'Mino Punten-boeking mislukt',
              }
            : {
                  button: {
                      href: inDashboard(
                          DashboardPage.Customers,
                          shop,
                          values.customerId,
                      ),
                      text: 'Puntensaldo van de klant controleren',
                  },
                  paragraphs: [
                      'De punten van een klant konden niet worden geboekt. Controleer het puntensaldo.',
                  ],
                  title: 'Mino Punten-boeking mislukt bij een klant',
              }),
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
        subject: `Mino Punten-boeking overgeslagen: bestelling #${number}`,
        title: 'Mino Punten-boeking overgeslagen',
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
        subject: `Mino Punten-saldo onvoldoende: bestelling #${number}`,
        title: 'Mino Punten-saldo onvoldoende',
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
        subject: orderNumber
            ? `Negatief Mino Punten-saldo: bestelling #${orderNumber}`
            : 'Negatief Mino Punten-saldo',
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
            ...(name === '' ? [] : [{ label: 'Klant', value: name }]),
            { label: 'Oude e-mailadres', value: oldEmail },
        ],
        paragraphs: [
            'Een klant klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Doe dit zelf bij de klant.',
        ],
        subject: 'E-mailadres van een klant handmatig terugzetten',
        title: 'E-mailadres handmatig terugzetten',
    }),
    isStillUseful: always,
});

export const shopOptOutFailed = defineAlertMail({
    kind: MessageKind.ShopOptOutFailed,
    label: 'Nieuwsbrief-afmelding verwerken',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.OptOutFailed],
    content: ({ customerId, email, isGivenUp }, shop) => ({
        button: {
            href: customerId
                ? inDashboard(DashboardPage.Customers, shop, customerId)
                : inDashboard(DashboardPage.PersonalData, shop),
            text: 'Klant bekijken',
        },
        paragraphs: [
            isGivenUp
                ? `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over. De winkel probeert het niet meer. Haal het adres daar zelf van de lijst.`
                : `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit na 1 dag nog niet over. De winkel blijft het proberen tot 7 dagen na de afmelding. Kijk of Brevo goed is gekoppeld.`,
        ],
        ...(isGivenUp && {
            subject: 'Nieuwsbrief-afmelding handmatig verwerken bij Brevo',
        }),
        title: isGivenUp
            ? 'Nieuwsbrief-afmelding handmatig verwerken'
            : 'Nieuwsbrief-afmelding wacht op Brevo',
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
    if (values.alert === AlertKind.OrderingStillOff) {
        return inDashboard(
            DashboardPage.Settings,
            shop,
            SettingGroup.Ordering,
        );
    }
    return values.alert === AlertKind.KeysUnreadable
        ? inDashboard(
              DashboardPage.Settings,
              shop,
              settingsOfService(values.service),
          )
        : inDashboard(DashboardPage.Dishes, shop, values.dishId);
}

export const shopSetupProblem = defineAlertMail({
    kind: MessageKind.ShopSetupProblem,
    label: 'Gerecht, koppeling of bestellen niet goed ingesteld',
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.DishNoVat],
        ALERT_VALUES[AlertKind.PreorderNoLimit],
        ALERT_VALUES[AlertKind.PublishRefused],
        ALERT_VALUES[AlertKind.KeysUnreadable],
        ALERT_VALUES[AlertKind.OrderingStillOff],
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
