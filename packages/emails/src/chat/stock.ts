import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import type { MailDish } from '../lib/values.ts';
import { defineAlert, toOrder, toStock } from './alert.ts';

const ELSEWHERE = 'Zet het product ook uit op Thuisbezorgd.';

function nameOf({ choices, name }: MailDish): string {
    return [name, ...choices].join(', ');
}

export const stockLow = defineAlert(AlertKind.StockLow, {
    isSilent: true,
    label: 'Gerecht bijna op',
    tell: ({ dish, left }) => ({
        links: [toStock()],
        paragraphs: [
            `Voorraad: ${left}. Vul de voorraad aan, of zet het product op tijd uit op Thuisbezorgd.`,
        ],
        title: `${nameOf(dish)} is bijna op`,
    }),
});

export const stockOut = defineAlert(AlertKind.StockOut, {
    label: 'Gerecht uitverkocht',
    tell: ({ dish }) => ({
        links: [toStock()],
        paragraphs: [`Voorraad: 0. ${ELSEWHERE}`],
        title: `${nameOf(dish)} is uitverkocht op de website`,
    }),
});

export const stockBelow = defineAlert(AlertKind.StockBelow, {
    label: 'Meer besteld dan er is',
    tell: ({ dish, number, short }) => ({
        links: [toStock(), toOrder(number)],
        paragraphs: [
            `Voor bestelling #${number} ${
                short === 1 ? 'is er 1' : `zijn er ${short}`
            } te weinig.`,
            `Maak het gerecht bij, of bel de klant als het niet meer lukt. ${ELSEWHERE}`,
        ],
        title: `Te weinig voorraad: ${nameOf(dish)}`,
    }),
});
