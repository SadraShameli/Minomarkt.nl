import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toCustomer } from './alert.ts';

export const optOutFailed = defineAlert(AlertKind.OptOutFailed, {
    isPersonal: true,
    label: 'Afmelding niet verwerkt bij Brevo',
    tell: ({ customerId, email }) => ({
        links: [toCustomer(customerId)],
        paragraphs: [
            `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over.`,
            'Haal het adres bij Brevo zelf van de lijst. In de winkel is de afmelding al opgeslagen.',
        ],
        title: 'Nieuwsbrief-afmelding met de hand verwerken',
    }),
});
