import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineAlert, toCustomer } from './alert.ts';

export const optOutFailed = defineAlert(AlertKind.OptOutFailed, {
    isPersonal: true,
    label: 'Afmelding niet verwerkt bij Brevo',
    tell: ({ customerId, email, isGivenUp }) => ({
        links: [toCustomer(customerId)],
        paragraphs: [
            isGivenUp
                ? `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit niet over. De winkel probeert het niet meer.`
                : `${email} heeft zich afgemeld voor de nieuwsbrief, maar Brevo nam dit na 1 dag nog niet over. De winkel blijft het proberen tot 7 dagen na de afmelding.`,
            isGivenUp
                ? 'Haal het adres bij Brevo zelf van de lijst. In de winkel is de afmelding al opgeslagen.'
                : 'Kijk of Brevo goed is gekoppeld. In de winkel is de afmelding al opgeslagen.',
        ],
        title: isGivenUp
            ? 'Nieuwsbrief-afmelding met de hand verwerken'
            : 'Nieuwsbrief-afmelding wacht op Brevo',
    }),
});
