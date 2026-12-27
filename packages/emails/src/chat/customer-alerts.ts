import { momentText } from '@minomarkt/shared/format';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import type { ChatMessage } from '../define.ts';
import { fromPerson } from '../lib/dutch.ts';
import { POINTS_BOOKING_NAMES, SMS_FAULT_TEXTS } from '../lib/names.ts';
import { defineAlert, toCustomer, toOrder } from './alert.ts';
import { bold } from './markup.ts';
import { Sign } from './texts.ts';

export const customerAlerts: readonly ChatMessage[] = [
    defineAlert(AlertKind.PointsFailed, {
        label: 'Puntenboeking mislukt',
        tell: (values) => ({
            links: [
                'number' in values
                    ? toOrder(values.number)
                    : toCustomer(values.customerId),
            ],
            paragraphs: [
                `${
                    'number' in values
                        ? `Bestelling #${values.number}`
                        : 'Een klant'
                }: ‘${POINTS_BOOKING_NAMES[values.booking]}’ is niet gelukt.`,
                'Controleer het puntensaldo van de klant en corrigeer het zo nodig.',
            ],
            title: 'Mino Punten-boeking mislukt',
        }),
    }),
    defineAlert(AlertKind.PointsSkipped, {
        label: 'Puntenboeking overgeslagen',
        tell: ({ booking, number }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Bestelling #${number}: ‘${POINTS_BOOKING_NAMES[booking]}’ is overgeslagen, omdat het saldo net werd bijgewerkt.`,
                'De winkel probeert het vannacht vanzelf opnieuw. Controleer morgen of de punten kloppen.',
            ],
            title: 'Mino Punten-boeking overgeslagen',
        }),
    }),
    defineAlert(AlertKind.PointsShort, {
        label: 'Te weinig punten',
        tell: ({ available, needed, number }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `Bestelling #${number}: nodig ${needed} punten, beschikbaar ${available} punten.`,
                'De korting staat al op de bestelling. Controleer de bestelling en beslis of je de korting laat staan.',
            ],
            title: 'Mino Punten-saldo onvoldoende',
        }),
    }),
    defineAlert(AlertKind.PointsNegative, {
        isPersonal: true,
        label: 'Puntensaldo onder nul',
        tell: ({ balance, customerId, name, orderNumber }) => ({
            links: [
                toCustomer(customerId),
                ...(orderNumber === null ? [] : [toOrder(orderNumber)]),
            ],
            paragraphs: [
                `${fromPerson(name) || 'Een klant'} staat op ${balance} punten${
                    orderNumber === null ? '' : ` na bestelling #${orderNumber}`
                }.`,
                'Bekijk de puntengeschiedenis en corrigeer het saldo zo nodig.',
            ],
            title: 'Negatief Mino Punten-saldo',
        }),
    }),
    defineAlert(AlertKind.SmsFailed, {
        isPersonal: true,
        label: 'Sms niet verstuurd',
        tell: ({ fault, message, number, phone }) => ({
            links: [toOrder(number)],
            paragraphs: [
                `De sms ‘${message}’ kwam niet aan. ${SMS_FAULT_TEXTS[fault]}`,
                phone === ''
                    ? 'Er staat geen telefoonnummer bij de bestelling. Zoek de klant op in het dashboard.'
                    : [`${Sign.Phone} `, bold(phone)],
            ],
            title: `Bel de klant van bestelling #${number}`,
        }),
    }),
    defineAlert(AlertKind.AccountNew, {
        isPersonal: true,
        isSilent: true,
        label: 'Nieuw account',
        tell: ({ customerId, name, registeredAt }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${fromPerson(name) || 'Een klant'} heeft een account gemaakt.`,
                momentText(registeredAt),
            ],
            sign: Sign.Customer,
            title: 'Nieuw account',
        }),
    }),
    defineAlert(AlertKind.OptOutFailed, {
        isPersonal: true,
        label: 'Afmelding niet verwerkt bij Brevo',
        tell: ({ customerId, email, isGivenUp }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                isGivenUp
                    ? `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over. De winkel probeert het niet meer.`
                    : `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit na 1 dag nog niet over. De winkel blijft het proberen tot 7 dagen na de afmelding.`,
                isGivenUp
                    ? 'Haal het adres bij Brevo zelf van de lijst. In de winkel is de afmelding al opgeslagen.'
                    : 'Kijk of Brevo goed is gekoppeld. In de winkel is de afmelding al opgeslagen.',
            ],
            title: isGivenUp
                ? 'Nieuwsbrief-afmelding met de hand verwerken'
                : 'Nieuwsbrief-afmelding wacht op Brevo',
        }),
    }),
    defineAlert(AlertKind.EmailByHand, {
        isPersonal: true,
        label: 'E-mailadres met de hand terugzetten',
        tell: ({ customerId, name, oldEmail }) => ({
            links: [toCustomer(customerId)],
            paragraphs: [
                `${fromPerson(name) || 'Een klant'} klikte op ‘Dit was ik niet’, maar het oude e-mailadres kon niet worden teruggezet. Waarschijnlijk staat er al een ander account op.`,
                `Zet ${oldEmail} zelf terug bij de klant.`,
            ],
            title: 'E-mailadres met de hand terugzetten',
        }),
    }),
];
