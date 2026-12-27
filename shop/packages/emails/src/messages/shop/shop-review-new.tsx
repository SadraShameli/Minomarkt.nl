import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '@minomarkt/emails/layout/alert-mail';
import { DashboardPage, inDashboard } from '@minomarkt/emails/lib/addresses';
import { ALERT_VALUES } from '@minomarkt/emails/lib/alerts';
import { always } from '@minomarkt/emails/lib/useful';

export const shopReviewNew = defineAlertMail({
    kind: MessageKind.ShopReviewNew,
    label: 'Nieuwe beoordeling',
    startsOn: true,
    values: ALERT_VALUES[AlertKind.ReviewNew],
    content: ({ dish, name, realBuyer, stars, text }, shop) => ({
        button: {
            href: inDashboard(DashboardPage.Reviews, shop),
            text: 'Beoordeling bekijken',
        },
        dish,
        facts: [
            { label: 'Beoordeling', value: `${stars} van 5 sterren` },
            { label: 'Naam', value: name },
            { label: 'Echte koper', value: realBuyer ? 'Ja' : 'Nee' },
        ],
        paragraphs: [
            'Er wacht een nieuwe beoordeling op je goedkeuring.',
        ],
        quote: text,
        title: `Nieuwe beoordeling: ${dish.name}`,
    }),
    isStillUseful: always,
});
