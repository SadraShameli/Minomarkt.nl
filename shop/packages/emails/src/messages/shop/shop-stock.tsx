import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { always } from '../../lib/useful.ts';

export const shopStockLow = defineAlertMail({
    kind: MessageKind.ShopStockLow,
    label: 'Lage voorraad',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.StockLow],
    content: ({ dish, left }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Dishes, shop, dish.id),
            text: 'Gerecht bekijken',
        },
        dish,
        paragraphs: [
            `Er zijn nog ${left} stuks van ${dish.name}.`,
        ],
        title: `Bijna op: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopStockOut = defineAlertMail({
    kind: MessageKind.ShopStockOut,
    label: 'Uitverkocht',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.StockOut],
    content: ({ dish }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Dishes, shop, dish.id),
            text: 'Gerecht bekijken',
        },
        dish,
        paragraphs: [
            `${dish.name} is uitverkocht.`,
            'Zet het product ook uit op Thuisbezorgd.',
        ],
        title: `Uitverkocht: ${dish.name}`,
    }),
    isStillUseful: always,
});

export const shopStockBelow = defineAlertMail({
    kind: MessageKind.ShopStockBelow,
    label: 'Nabestelling',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.StockBelow],
    content: ({ dish, number, short }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Dishes, shop, dish.id),
            text: 'Gerecht bekijken',
        },
        dish,
        facts: [
            { label: 'Bestelling', value: `#${number}` },
            { label: 'Te weinig', value: `${short}` },
        ],
        paragraphs: [
            `Van ${dish.name} zijn er ${short} te weinig voor bestelling #${number}. Bel de klant als het niet meer lukt.`,
        ],
        title: `Te weinig voorraad: ${dish.name}`,
    }),
    isStillUseful: always,
});
