export const errors = {
    blocks: { browser: 'Browser', general: 'Algemeen', server: 'Server' },
    fields: {
        browserDsn: {
            fault: 'Begin het adres met https://.',
            hint: 'Leeg betekent: hetzelfde adres als de server.',
            label: 'Browser-DSN',
        },
        browserTraces: {
            fault: 'Vul een getal in van 0 tot en met 1.',
            label: 'Aandeel metingen, browser',
        },
        enabled: { label: 'Sentry inschakelen' },
        environment: {
            hint: 'Laat leeg om dit vanzelf te laten invullen.',
            label: 'Omgeving',
        },
        errorReplays: {
            fault: 'Vul een getal in van 0 tot en met 1.',
            hint: '0 is uit.',
            label: 'Aandeel opnamen bij een fout',
        },
        sendPersonalData: {
            hint: 'Alleen het accountnummer en het e-mailadres gaan dan mee. Zet dit ook in je privacytekst.',
            label: 'Persoonsgegevens meesturen',
        },
        serverDsn: {
            fault: 'Begin het adres met https://.',
            hint: 'Een ander adres telt pas als de winkel opnieuw is gestart.',
            label: 'Server-DSN',
        },
        serverTraces: {
            fault: 'Vul een getal in van 0 tot en met 1.',
            label: 'Aandeel metingen, server',
        },
        sessionReplays: {
            fault: 'Vul een getal in van 0 tot en met 1.',
            label: 'Aandeel opnamen',
        },
    },
    notices: {
        restart:
            'Het nieuwe adres telt pas als de winkel in Dokploy opnieuw is gestart.',
    },
};
