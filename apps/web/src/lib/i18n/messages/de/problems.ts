import type { Translated } from '@minomarkt/shared/translated';

import type { problems as source } from '~/lib/i18n/messages/nl/problems';

export const problems: Translated<typeof source> = {
    account: {
        addressInUse:
            'Diese E-Mail-Adresse gehört schon zu einem anderen Konto. Deine E-Mail-Adresse wurde nicht geändert.',
        addressInUseGoogle:
            'Es gibt schon ein Konto mit dieser E-Mail-Adresse. Melde dich mit einem Link per E-Mail an und verbinde Google danach bei deinen Daten.',
        askLater: 'Zu viele Anfragen. Versuch es später noch einmal.',
        deadLink:
            'Dieser Link ist ungültig oder wurde schon benutzt. Fordere einen neuen an.',
        googleInUse: 'Dieses Google-Konto gehört schon zu einem anderen Konto.',
        googleUnconfirmed:
            'Google hat uns keine bestätigte E-Mail-Adresse gegeben.',
        messageOff:
            'Wir können diese E-Mail gerade nicht senden. Bitte kontaktiere uns.',
        messageOffSignIn:
            'Wir können dir gerade keinen Anmeldelink mailen. Melde dich mit deinem Passwort oder mit Google an.',
        noMailToday:
            'Wir können heute keine E-Mails für Konten mehr senden. Versuch es morgen noch einmal.',
        noMailTodayPassword:
            'Wir können heute kaum noch E-Mails für Konten senden. Wenn keine E-Mail kommt, versuch es morgen noch einmal.',
        noMailTodaySignIn:
            'Wir können dir heute keinen Anmeldelink mailen. Melde dich mit deinem Passwort oder mit Google an, oder versuch es morgen noch einmal.',
        otherCustomer:
            'Du bist inzwischen mit einem anderen Konto angemeldet. Es wurde nichts gespeichert.',
        passwordTooShort: 'Nimm mindestens {minimum} Zeichen.',
        postcodeInvalid: 'Diese Postleitzahl ist ungültig.',
        postcodeUnavailable:
            'Die Adresssuche geht gerade nicht. Gib Straße und Ort selbst ein.',
        postcodeUnknown: 'Adresse nicht gefunden.',
        signInFailed:
            'Diese E-Mail-Adresse oder dieses Passwort stimmt nicht. Du kannst dich auch mit einem Link per E-Mail oder mit Google anmelden.',
        signInFailedGoogle:
            'Die Anmeldung mit Google hat nicht geklappt. Versuch es noch einmal oder wähle einen anderen Weg.',
        staffAddress: 'Melde dich auf der Seite für Mitarbeiter an.',
        tooManySignIns:
            'Zu viele Anmeldeversuche. Versuch es in ein paar Minuten noch einmal.',
        wrongPassword: 'Dieses Passwort stimmt nicht. Versuch es noch einmal.',
    },
};
