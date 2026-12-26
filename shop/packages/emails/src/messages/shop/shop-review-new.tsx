import {
    AlertKind,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';

import { defineAlertMail } from '../../layout/alert-mail.tsx';
import { DashboardPage, inDashboard } from '../../lib/addresses.ts';
import { ALERT_VALUES } from '../../lib/alerts.ts';
import { always } from '../../lib/useful.ts';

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
