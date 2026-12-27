import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { always } from '@minomarkt/emails/lib/useful';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

export const shopMailboxChanged = defineAlertMail({
    kind: MessageKind.ShopMailboxChanged,
    label: 'Beheeradres gewijzigd',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.MailboxChanged],
    content: ({ newEmail }, shop) => ({
        button: {
            href: inDashboard(
                DashboardPage.Settings,
                shop,
                SettingGroup.Messages,
            ),
            text: 'Instellingen openen',
        },
        paragraphs: [`Meldingen van de winkel gaan vanaf nu naar ${newEmail}.`],
        title: 'Adres voor meldingen gewijzigd',
    }),
    isStillUseful: always,
});
