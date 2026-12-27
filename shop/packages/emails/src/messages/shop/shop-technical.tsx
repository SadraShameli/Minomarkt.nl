import * as z from 'zod';

import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import type { ShopDetails } from '@minomarkt/emails/define';
import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { technicalText, type TechnicalValues } from '@minomarkt/emails/lib/alert-texts';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { always } from '@minomarkt/emails/lib/useful';

function technicalPage(values: TechnicalValues, shop: ShopDetails): string {
    switch (values.alert) {
        case AlertKind.ChoiceStockWrong:
            return inDashboard(DashboardPage.Dishes, shop, values.dishId);
        case AlertKind.EraseFailed:
            return inDashboard(DashboardPage.PersonalData, shop);
        case AlertKind.FiguresDiffer:
            return inDashboard(DashboardPage.Figures, shop);
        default:
            return inDashboard(DashboardPage.Status, shop);
    }
}

export const shopTechnical = defineAlertMail({
    kind: MessageKind.ShopTechnical,
    label: 'Technisch probleem',
    startsOn: true,
    values: z.discriminatedUnion('alert', [
        ALERT_VALUES[AlertKind.ChoiceStockWrong],
        ALERT_VALUES[AlertKind.SearchRefreshRefused],
        ALERT_VALUES[AlertKind.GoogleFailed],
        ALERT_VALUES[AlertKind.FiguresDiffer],
        ALERT_VALUES[AlertKind.EraseFailed],
        ALERT_VALUES[AlertKind.JobFailed],
        ALERT_VALUES[AlertKind.BackupLate],
        ALERT_VALUES[AlertKind.RestoreCheck],
    ]),
    content: (values, shop) => ({
        ...technicalText(values),
        button: {
            href: technicalPage(values, shop),
            text: 'Open in het dashboard',
        },
    }),
    isStillUseful: always,
});
