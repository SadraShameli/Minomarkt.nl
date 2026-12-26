import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';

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
