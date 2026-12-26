import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { PrivacyKind } from '@minomarkt/shared/values/people';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { momentText } from '../../lib/dutch.ts';
import { always } from '../../lib/useful.ts';

export const shopPrivacyRequest = defineAlertMail({
    kind: MessageKind.ShopPrivacyRequest,
    label: 'Gegevensverzoek bevestigd',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.PrivacyRequest],
    content: ({ confirmedAt, request }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.PersonalData, shop),
            text: 'Verzoek bekijken',
        },
        facts: [
            {
                label: 'Verzoek',
                value:
                    request === PrivacyKind.Copy
                        ? 'Kopie van de gegevens'
                        : 'Gegevens wissen',
            },
            { label: 'Bevestigd op', value: momentText(confirmedAt) },
        ],
        paragraphs: [
            'Een klant heeft een verzoek over persoonsgegevens bevestigd.',
        ],
        title: 'Gegevensverzoek bevestigd',
    }),
    isStillUseful: always,
});
