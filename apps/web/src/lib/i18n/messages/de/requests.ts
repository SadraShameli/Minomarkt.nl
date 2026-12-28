import type { Translated } from '@minomarkt/shared/translated';

import type { requests as source } from '~/lib/i18n/messages/nl/requests';

export const requests: Translated<typeof source> = {
    faults: {
        date: 'Gib das Datum als TT/MM/JJJJ ein.',
        dateTooEarly: 'Wähle ein Datum ab morgen.',
        email: 'Gib eine gültige E-Mail-Adresse ein.',
        emailTooLong:
            'Diese E-Mail-Adresse ist zu lang. Nimm eine mit höchstens {maximum} Zeichen.',
        number: 'Gib eine Zahl ab 1 ein.',
        phone: 'Gib eine gültige Telefonnummer ein.',
        required: '{field} ist ein Pflichtfeld.',
        tooLong: 'Höchstens {maximum} Zeichen, bitte.',
    },
    fields: {
        date: 'Datum',
        email: 'E-Mail-Adresse',
        message: 'Nachricht',
        name: 'Name',
        people: 'Anzahl Personen',
        phone: 'Telefon',
        wishes: 'Wünsche',
    },
    hints: {
        date: 'TT/MM/JJJJ',
        email: 'Deine E-Mail-Adresse',
        wishes: 'Z. B. Uhrzeit, Gerichte, Allergien',
    },
    privacy:
        'Wir nutzen deine Daten nur, um dich zu kontaktieren. Mehr in unserer <link>Datenschutzerklärung</link>.',
    refused: {
        notSent:
            'Das Senden hat nicht geklappt. Versuch es noch einmal oder ruf uns an.',
        signupCancelled:
            'Deine Anmeldung ist nicht angekommen. Melde dich bei uns, wenn du den Newsletter möchtest.',
        signupFailed:
            'Die Anmeldung hat nicht geklappt. Versuch es später noch einmal.',
        tooMany: 'Zu viele Anfragen. Versuch es später noch einmal.',
    },
    send: {
        catering: 'Anfrage senden',
        contact: 'Senden',
        newsletter: 'Anmelden',
    },
    thanks: {
        catering: 'Wir rufen dich so schnell wie möglich an.',
        contact: 'Wir melden uns so schnell wie möglich bei dir.',
        newsletter:
            'Fast geschafft! Klick auf den Link in der E-Mail, die wir dir schicken. Stehst du schon auf der Liste? Dann bekommst du keine E-Mail und musst nichts tun.',
        title: 'Danke!',
        waiting:
            'Deine Anmeldung ist da. Die E-Mail mit dem Bestätigungslink kommt später. Wenn viel los ist, kommt sie erst morgen.',
    },
};
