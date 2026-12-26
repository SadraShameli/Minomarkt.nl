import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { DashboardPage } from '../lib/addresses.ts';
import { setupText } from '../lib/alert-texts.ts';
import { defineAlert, toPage } from './alert.ts';

export const dishNoVat = defineAlert(AlertKind.DishNoVat, {
    isSilent: true,
    label: 'Gerecht zonder btw-tarief',
    tell: (values) => ({
        ...setupText(values),
        links: [toPage(DashboardPage.Dishes, values.dishId)],
    }),
});

export const preorderNoLimit = defineAlert(AlertKind.PreorderNoLimit, {
    isSilent: true,
    label: 'Pre-order zonder maximum',
    tell: (values) => ({
        ...setupText(values),
        links: [toPage(DashboardPage.Dishes, values.dishId)],
    }),
});
