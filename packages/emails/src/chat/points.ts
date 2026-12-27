import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { POINTS_BOOKING_NAMES } from '../lib/names.ts';
import { defineAlert, toCustomer, toOrder } from './alert.ts';

export const pointsFailed = defineAlert(AlertKind.PointsFailed, {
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
});

export const pointsSkipped = defineAlert(AlertKind.PointsSkipped, {
    label: 'Puntenboeking overgeslagen',
    tell: ({ booking, number }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `Bestelling #${number}: ‘${POINTS_BOOKING_NAMES[booking]}’ is overgeslagen, omdat het saldo net werd bijgewerkt.`,
            'De winkel probeert het vannacht vanzelf opnieuw. Controleer morgen of de punten kloppen.',
        ],
        title: 'Mino Punten-boeking overgeslagen',
    }),
});

export const pointsShort = defineAlert(AlertKind.PointsShort, {
    label: 'Te weinig punten',
    tell: ({ available, needed, number }) => ({
        links: [toOrder(number)],
        paragraphs: [
            `Bestelling #${number}: nodig ${needed} punten, beschikbaar ${available} punten.`,
            'De korting staat al op de bestelling. Controleer de bestelling en beslis of je de korting laat staan.',
        ],
        title: 'Mino Punten-saldo onvoldoende',
    }),
});

export const pointsNegative = defineAlert(AlertKind.PointsNegative, {
    isPersonal: true,
    label: 'Puntensaldo onder nul',
    tell: ({ balance, customerId, name, orderNumber }) => ({
        links: [
            toCustomer(customerId),
            ...(orderNumber === null ? [] : [toOrder(orderNumber)]),
        ],
        paragraphs: [
            `${name || 'Een klant'} staat op ${balance} punten${
                orderNumber === null ? '' : ` na bestelling #${orderNumber}`
            }.`,
            'Bekijk de puntengeschiedenis en corrigeer het saldo zo nodig.',
        ],
        title: 'Negatief Mino Punten-saldo',
    }),
});
