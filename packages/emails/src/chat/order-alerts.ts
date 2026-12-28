import { amountText } from '@minomarkt/shared/amounts';
import { dayText, momentText, shortDayText } from '@minomarkt/shared/format';
import { AlertKind, ChatTopic } from '@minomarkt/shared/values/message-kinds';
import { LatePayment, OrderState } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';

import type { ChatMessage } from '../define.ts';
import {
    type AlertText,
    dueText,
    type DueValues,
    paymentCheckText,
    type PaymentCheckValues,
} from '../lib/alert-texts.ts';
import { whileOrderIs } from '../lib/useful.ts';
import { asLinks, defineAlert, toOrder, toOtherTimes } from './alert.ts';
import { delayButtons, nextStepButtons } from './order-buttons.ts';
import { Sign } from './texts.ts';

const WHAT_TO_DO = {
    [LatePayment.Full]:
        'De afhaaltijd is intussen vol. Maak de bestelling toch, of bel de klant voor een andere tijd.',
    [LatePayment.Over]:
        'De afhaaltijd kan niet meer. Bel de klant voor een nieuwe tijd.',
} as const satisfies Readonly<Record<LatePayment, string>>;

function withPickup(values: DueValues): AlertText {
    const { paragraphs, title } = dueText(values);
    const { day, end, start } = values.pickup;
    return {
        paragraphs: [
            ...paragraphs,
            `Afhalen ${shortDayText(day)} ${start}–${end}`,
        ],
        title,
    };
}

function tellCheck(values: PaymentCheckValues) {
    return { ...paymentCheckText(values), links: [toOrder(values.number)] };
}

export const orderAlerts: readonly ChatMessage[] = [
    defineAlert(AlertKind.OrderFailed, {
        isSilent: true,
        isStillUseful: whileOrderIs(OrderState.WaitingForPayment),
        label: 'Betaling mislukt',
        tell: ({ order: { heldUntil, number, openCents } }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `De betaling van ${amountText(openCents)} is mislukt.`,
                heldUntil === null
                    ? 'De klant kan het nog een keer proberen.'
                    : `De klant kan nog betalen tot ${momentText(heldUntil)}. Tot dan blijft de afhaaltijd bezet.`,
                'Je hoeft nog niets te maken.',
            ],
            title: `Betaling van bestelling #${number} mislukt`,
        }),
    }),
    defineAlert(AlertKind.OrderDue, {
        isStillUseful: whileOrderIs(OrderState.Received, OrderState.Preparing),
        label: 'Bestelling binnen een uur klaarmaken',
        tell: (values) => ({
            ...withPickup(values),
            links: [
                ...asLinks(nextStepButtons(values)),
                toOrder(values.number),
            ],
            sign: Sign.Busy,
        }),
        topic: ChatTopic.Orders,
    }),
    defineAlert(AlertKind.OrderOverdue, {
        isStillUseful: whileOrderIs(...TO_BE_PICKED_UP),
        label: 'Bestelling over de afhaaltijd',
        tell: (values) => ({
            ...withPickup(values),
            links: [
                ...asLinks([
                    ...nextStepButtons(values),
                    ...delayButtons(values),
                ]),
                toOrder(values.number),
            ],
        }),
    }),
    defineAlert(AlertKind.RefundFailed, {
        label: 'Terugbetaling mislukt',
        tell: ({ amountCents, cancelRequested, number, reason }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `${amountText(amountCents)} is niet terugbetaald. ${reason}`,
                ...(cancelRequested
                    ? [
                          'De bestelling staat op ‘Annulering aangevraagd’ tot het geld terug is.',
                      ]
                    : []),
                'De eigenaar kan het in het dashboard opnieuw proberen, of het bedrag zelf teruggeven en dat daar noteren.',
            ],
            title: `Terugbetaling van bestelling #${number} mislukt`,
        }),
    }),
    defineAlert(AlertKind.Chargeback, {
        label: 'Betaling teruggehaald',
        tell: ({ amountCents, day, isCancelled, mustGoBack, number }) =>
            mustGoBack
                ? {
                      links: [toOrder(number)],
                      paragraphs: [
                          isCancelled
                              ? `Op ${dayText(day)} gaf de bank ${amountText(amountCents)} terug aan de winkel, maar de bestelling is al geannuleerd.`
                              : `Op ${dayText(day)} gaf de bank geld terug aan de winkel. ${amountText(amountCents)} daarvan is voor een gerecht dat intussen van de bestelling is gehaald.`,
                          'De eigenaar kan het bedrag in het dashboard terugbetalen aan de klant.',
                      ],
                      title: isCancelled
                          ? `Betaal bestelling #${number} terug`
                          : `Betaal ${amountText(amountCents)} van bestelling #${number} terug`,
                  }
                : {
                      links: [toOrder(number)],
                      paragraphs: [
                          `Op ${dayText(day)} heeft de klant ${amountText(amountCents)} via de bank teruggehaald.`,
                          'De bestelling houdt haar status. Betaal dit bedrag niet ook nog terug.',
                          'Neem contact op met de klant als je niet weet waarom.',
                      ],
                      title: `Betaling van bestelling #${number} teruggehaald`,
                  },
    }),
    defineAlert(AlertKind.OutsideRefund, {
        label: 'Terugbetaald bij Mollie',
        tell: ({ amountCents, day, number }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Op ${dayText(day)} is ${amountText(amountCents)} bij Mollie terugbetaald, buiten het dashboard om.`,
                'De bestelling houdt haar status. Betaal dit bedrag niet nog een keer terug.',
                'Doe een terugbetaling voortaan in het dashboard.',
            ],
            title: `Bestelling #${number} terugbetaald bij Mollie`,
        }),
    }),
    defineAlert(AlertKind.LatePayment, {
        label: 'Betaling te laat binnen',
        tell: ({ amountCents, late, number }) => ({
            links: [toOrder(number), toOtherTimes(number)],
            paragraphs: [
                `${amountText(amountCents)} kwam binnen nadat de afhaaltijd was vrijgegeven. De bestelling is betaald.`,
                WHAT_TO_DO[late],
            ],
            title: `Late betaling voor bestelling #${number}`,
        }),
    }),
    defineAlert(AlertKind.PaidOnlineAfterAll, {
        label: 'Contante bestelling online betaald',
        tell: tellCheck,
    }),
    defineAlert(AlertKind.PaymentSentBack, {
        label: 'Betaling vanzelf teruggestuurd',
        tell: (values) => ({ ...tellCheck(values), sign: Sign.Money }),
    }),
    defineAlert(AlertKind.PaymentCheck, {
        label: 'Betaling controleren',
        tell: tellCheck,
    }),
];
