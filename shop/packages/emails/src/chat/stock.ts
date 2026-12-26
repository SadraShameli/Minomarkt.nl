import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toOrder, toStock } from './alert.ts';

const ELSEWHERE = 'Zet het product ook uit op Thuisbezorgd.';

export const stockLow = defineAlert(AlertKind.StockLow, {
    isSilent: true,
    label: 'Gerecht bijna op',
    tell: ({ dish, left }) => ({
        links: [toStock()],
        paragraphs: [
            `Voorraad: ${left}. Vul de voorraad aan, of zet het product op tijd uit op Thuisbezorgd.`,
        ],
        title: `${dish.name} is bijna op`,
    }),
});

export const stockOut = defineAlert(AlertKind.StockOut, {
    label: 'Gerecht uitverkocht',
    tell: ({ dish }) => ({
        links: [toStock()],
        paragraphs: [`Voorraad: 0. ${ELSEWHERE}`],
        title: `${dish.name} is uitverkocht op de website`,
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
        title: `Te weinig voorraad: ${dish.name}`,
    }),
});
