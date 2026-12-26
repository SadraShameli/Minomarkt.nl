import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { always } from '../../lib/useful.ts';

export const shopMailboxChanged = defineAlertMail({
    kind: MessageKind.ShopMailboxChanged,
    label: 'Beheeradres gewijzigd',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.MailboxChanged],
    content: ({ newEmail }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Settings, shop, SettingGroup.Messages),
            text: 'Instellingen openen',
        },
        paragraphs: [
            `Meldingen van de winkel gaan vanaf nu naar ${newEmail}.`,
        ],
        title: 'Adres voor meldingen gewijzigd',
    }),
    isStillUseful: always,
});
