import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { messageFailedText } from '@minomarkt/emails/lib/alert-texts';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { CHANNEL_NAMES } from '@minomarkt/emails/lib/names';
import { always } from '@minomarkt/emails/lib/useful';

export const shopMessageFailed = defineAlertMail({
    kind: MessageKind.ShopMessageFailed,
    label: 'Bericht blijft mislukken',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.MessageFailed],
    content: (values, shop) => ({
        ...messageFailedText(values),
        button: {
            href: inDashboard(DashboardPage.Status, shop),
            text: 'Status bekijken',
        },
        facts: [
            { label: 'Manier', value: CHANNEL_NAMES[values.channel] },
            { label: 'Laatste poging', value: momentText(values.lastTriedAt) },
        ],
    }),
    isStillUseful: always,
});
