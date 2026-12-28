import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import type { ChatMessage } from '../define.ts';
import { DashboardPage } from '../lib/addresses.ts';
import { setupText, type SetupValues } from '../lib/alert-texts.ts';
import type { MailDish } from '../lib/values.ts';
import { defineAlert, toOrder, toPage, toStock } from './alert.ts';

const ELSEWHERE = 'Zet het product ook uit op Thuisbezorgd.';

function nameOf({ choices, name }: MailDish): string {
    return [name, ...choices].join(', ');
}

function tellCheck(values: Extract<SetupValues, { dishId: string }>) {
    return {
        ...setupText(values),
        links: [toPage(DashboardPage.Dishes, values.dishId)],
    };
}

export const dishAlerts: readonly ChatMessage[] = [
    defineAlert(AlertKind.StockLow, {
        isSilent: true,
        label: 'Gerecht bijna op',
        tell: ({ dish, left }) => ({
            links: [toStock()],
            paragraphs: [
                `Voorraad: ${left}. Vul de voorraad aan, of zet het product op tijd uit op Thuisbezorgd.`,
            ],
            title: `${nameOf(dish)} is bijna op`,
        }),
    }),
    defineAlert(AlertKind.StockOut, {
        label: 'Gerecht uitverkocht',
        tell: ({ dish }) => ({
            links: [toStock()],
            paragraphs: [`Voorraad: 0. ${ELSEWHERE}`],
            title: `${nameOf(dish)} is uitverkocht op de website`,
        }),
    }),
    defineAlert(AlertKind.StockBelow, {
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
    }),
    defineAlert(AlertKind.DishNoVat, {
        isSilent: true,
        label: 'Gerecht zonder btw-tarief',
        tell: tellCheck,
    }),
    defineAlert(AlertKind.PreorderNoLimit, {
        isSilent: true,
        label: 'Pre-order zonder maximum',
        tell: tellCheck,
    }),
    defineAlert(AlertKind.PublishRefused, {
        isSilent: true,
        label: 'Gepland gerecht of pakket niet online gezet',
        tell: tellCheck,
    }),
];
