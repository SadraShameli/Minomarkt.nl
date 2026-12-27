import { NewsletterProvider } from '@minomarkt/shared/settings/newsletter';

export const newsletter = {
    blocks: { brevo: 'Brevo', general: 'Nieuwsbrief', webhook: 'Webhook' },
    fields: {
        brevoKey: {
            fault: 'Brevo weigert deze sleutel.',
            label: 'Brevo-sleutel',
        },
        brevoListId: {
            fault: 'Deze lijst bestaat niet bij Brevo. Vul alleen cijfers in.',
            label: 'Lijst bij Brevo',
        },
        brevoTemplateId: {
            fault: 'Vul alleen cijfers in.',
            hint: 'Wordt vanzelf ingevuld als de mail bij Brevo wordt klaargezet.',
            label: 'Bevestigingsmail bij Brevo',
        },
        enabled: {
            hint: 'Kan alleen aan met een sleutel en een lijst.',
            label: 'Nieuwsbrief inschakelen',
        },
        provider: {
            choices: {
                [NewsletterProvider.Brevo]: 'Brevo',
            } satisfies Readonly<Record<NewsletterProvider, string>>,
            label: 'E-mailprovider',
        },
        webhookSecret: {
            hint: 'De winkel maakt dit geheim zelf.',
            label: 'Geheim van de webhook',
        },
    },
    notices: {
        address:
            'Webhook-adres voor Brevo. Plak dit bij Brevo en deel het met niemand.',
        noAddress:
            'Het adres verschijnt hier nadat je de eerste keer hebt opgeslagen.',
    },
};
