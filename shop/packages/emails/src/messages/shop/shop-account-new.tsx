import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { always } from '@minomarkt/emails/lib/useful';

export const shopAccountNew = defineAlertMail({
    kind: MessageKind.ShopAccountNew,
    label: 'Nieuw account',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.AccountNew],
    content: ({ customerId, email, name, registeredAt }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Customers, shop, customerId),
            text: 'Klant bekijken',
        },
        facts: [
            ...(name === '' ? [] : [{ label: 'Naam', value: name }]),
            { label: 'E-mail', value: email },
            { label: 'Geregistreerd', value: momentText(registeredAt) },
        ],
        paragraphs: [],
        subject: `Nieuw account: ${name || email}`,
        title: 'Nieuw account aangemaakt',
    }),
    isStillUseful: always,
});
