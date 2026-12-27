import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { PrivacyKind } from '@minomarkt/shared/values/people';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { always } from '@minomarkt/emails/lib/useful';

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
