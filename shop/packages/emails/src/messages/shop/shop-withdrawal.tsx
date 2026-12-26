import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';

export const shopWithdrawal = defineAlertMail({
    kind: MessageKind.ShopWithdrawal,
    label: 'Annulering aangevraagd',
    startsOn: false,
    values: ALERT_VALUES[AlertKind.Withdrawal],
    content: ({ askedAt, email, name, number, orderId, periodOver, placedAt }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Orders, shop, orderId),
            text: 'Bestelling bekijken',
        },
        facts: [
            { label: 'Bestelling', value: `#${number}` },
            { label: 'Naam', value: name },
            ...(email ? [{ label: 'E-mail', value: email }] : []),
            { label: 'Geplaatst op', value: momentText(placedAt) },
            { label: 'Aangevraagd op', value: momentText(askedAt) },
        ],
        paragraphs: [
            'Een klant wil een bestelling herroepen.',
            'Het verzoek is aan een bestelling gekoppeld. Er staat een notitie bij die bestelling.',
            ...(periodOver ? ['Let op: de bedenktijd is voorbij.'] : []),
        ],
        title: `Annulering aangevraagd voor bestelling #${number}`,
    }),
    isStillUseful: always,
});
