import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

export const messages = {
    channels: {
        [MessageChannel.Dashboard]: 'Dashboard',
        [MessageChannel.Email]: 'E-mail',
        [MessageChannel.Sms]: 'Sms',
        [MessageChannel.Telegram]: 'Telegram',
    } satisfies Readonly<Record<MessageChannel, string>>,
    columns: {
        at: 'Tijd',
        channel: 'Manier',
        label: 'Bericht',
        result: 'Resultaat',
    },
    failed: 'De berichten kunnen nu niet worden getoond.',
    nobody: 'De klant heeft geen e-mailadres dat werkt en krijgt ook geen sms. Bel de klant.',
    none: 'Er zijn nog geen berichten verstuurd.',
    note: {
        explanation: {
            [MessageChannel.Email]:
                'De klant krijgt deze notitie per e-mail. Ze komt ook bij de bestelling te staan.',
            [MessageChannel.Sms]:
                'De klant heeft geen e-mailadres dat werkt en krijgt deze notitie per sms. Ze komt ook bij de bestelling te staan.',
        },
        label: 'Notitie voor de klant',
        open: 'Notitie sturen',
        send: 'Versturen',
        tooLong:
            'Deze notitie is te lang voor een sms. De klant krijgt alleen het begin, met de vraag om te bellen. Maak de tekst korter of bel de klant.',
    },
    results: {
        [MessageState.Failed]: 'Niet gelukt',
        [MessageState.NotNeeded]: 'Niet meer nodig',
        [MessageState.Open]: 'Wordt verstuurd',
        [MessageState.Sending]: 'Wordt verstuurd',
        [MessageState.Sent]: 'Verstuurd',
        noAddress: 'Geen e-mailadres',
    } satisfies Readonly<Record<MessageState | 'noAddress', string>>,
    send: {
        choice: '{{label}}, per {{way}}',
        choose: 'Kies een bericht',
        explanation:
            'Je ziet alleen berichten die nu bij de bestelling passen. Een bericht dat uitstaat, kun je hier toch versturen.',
        label: 'Bericht',
        noAddress: '{{label}}: geen e-mailadres',
        nothing: 'Bij deze bestelling past nu geen bericht.',
        open: 'Bericht sturen',
        send: 'Versturen',
    },
    sent: 'Het bericht wordt verstuurd.',
    title: 'Berichten',
    wait: 'De berichten worden geladen.',
    ways: {
        [MessageChannel.Email]: 'e-mail',
        [MessageChannel.Sms]: 'sms',
    },
};
