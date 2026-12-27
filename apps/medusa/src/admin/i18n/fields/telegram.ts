import { ChatService } from '@minomarkt/shared/settings/telegram';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { FormKind } from '@minomarkt/shared/values/requests';

export const telegram = {
    blocks: { bots: 'Bots', chats: 'Chats' },
    fields: {
        bots: {
            add: 'Bot toevoegen',
            enabled: { label: 'Bot staat aan' },
            label: 'Bots',
            localWebhookUrl: {
                fault: 'Begin de link met https://.',
                label: 'Webhook-adres voor lokaal testen',
            },
            token: {
                fault: 'Telegram weigert deze sleutel.',
                label: 'Sleutel van de bot',
            },
            type: {
                choices: {
                    [ChatService.Telegram]: 'Telegram',
                } satisfies Readonly<Record<ChatService, string>>,
                label: 'Soort',
            },
            webhookSecret: { label: 'Geheim van de webhook' },
        },
        chats: {
            add: 'Chat toevoegen',
            bot: { label: 'Bot' },
            chatId: {
                fault: 'Vul een nummer in dat er nog niet bij staat. Het mag met - beginnen.',
                label: 'Chatnummer',
            },
            events: {
                choices: {
                    [ChatEvent.Received]: 'Nieuwe bestelling',
                    [ChatEvent.Preparing]: 'In voorbereiding',
                    [ChatEvent.Ready]: 'Klaar voor afhalen',
                    [ChatEvent.Cancelled]: 'Geannuleerd',
                    [ChatEvent.PickedUp]: 'Opgehaald',
                } satisfies Readonly<Record<ChatEvent, string>>,
                label: 'Gebeurtenissen',
            },
            fault: 'Een bot die aan staat heeft minstens één chat nodig die aan staat.',
            forms: {
                choices: {
                    [FormKind.Catering]: 'Catering',
                    [FormKind.Contact]: 'Contact',
                    [FormKind.Newsletter]: 'Nieuwsbrief',
                } satisfies Readonly<Record<FormKind, string>>,
                hint: 'Zonder keuze komt er geen bericht en kun je ze ook niet in Telegram openen. De mail blijft.',
                label: 'Formulieren in de chat',
            },
            label: { fault: 'Vul een naam in.', label: 'Naam van de chat' },
            on: { label: 'Chat staat aan' },
            silent: { label: 'Zonder geluid' },
        },
    },
    notices: {
        connected: 'Verbonden',
        connection: 'Verbinding: {{state}}',
        disconnected: 'Niet verbonden',
        lastError: 'Laatste fout: {{error}}',
        name: 'Naam bij Telegram: @{{name}}',
        no_key: 'Geen sleutel',
        off: 'Uit',
        refreshCommands: 'Opdrachten vernieuwen',
        refreshConnection: 'Verbinding vernieuwen',
        refreshed: 'Vernieuwd.',
        refreshFailed: 'Niet alles is gelukt. Bekijk de verbinding hierboven.',
        saveChats: 'Chats opslaan',
        topics: 'Onderwerpen in deze groep: {{number}}',
        unknown: 'Telegram geeft geen antwoord',
        waiting: 'Wachtende berichten: {{number}}',
    },
};
