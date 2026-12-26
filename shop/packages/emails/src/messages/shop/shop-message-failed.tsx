import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { messageFailedText } from '../../lib/alert-texts.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { CHANNEL_NAMES } from '../../lib/names.ts';
import { always } from '../../lib/useful.ts';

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
