import type { Translated } from '@minomarkt/shared/translated';

import type { signIn as source } from '~/lib/i18n/messages/nl/sign-in';

export const signIn: Translated<typeof source> = {
    benefits: {
        addresses: {
            text: 'Speichere mehrere Adressen, um schneller zu bestellen.',
            title: 'Adressen',
        },
        points: {
            text: 'Sammle mit jeder Bestellung Mino Punkte und löse sie gegen Rabatt ein.',
            title: 'Mino Punkte',
        },
        saved: {
            text: 'Speichere deine Lieblingsgerichte, um sie später schnell wiederzufinden und zu bestellen.',
            title: 'Merkliste',
        },
        title: 'Mit einem Konto',
    },
    card: {
        forgotten: 'Passwort vergessen?',
        google: 'Weiter mit Google',
        next: 'Weiter',
        nextText:
            'Du meldest dich mit einem Link aus einer E-Mail an oder erstellst so ein Konto.',
        orByEmail: 'oder mit deiner E-Mail-Adresse',
        password: 'Passwort',
        signIn: 'Anmelden',
        stay: 'Angemeldet bleiben',
        title: 'Anmelden oder Konto erstellen',
        withLink: 'Lieber ein Link per E-Mail?',
        withPassword: 'Lieber mit Passwort anmelden?',
    },
    errors: {
        currentPassword: 'Gib dein aktuelles Passwort ein.',
        emailTooLong:
            'Diese E-Mail-Adresse ist zu lang. Nimm eine mit höchstens {maximum} Zeichen.',
        passwordsDiffer: 'Die Passwörter stimmen nicht überein.',
        required: '{field} ist ein Pflichtfeld.',
        tooLong: 'Nimm höchstens {maximum} Zeichen.',
        tooShort: 'Nimm mindestens {minimum} Zeichen.',
    },
    needsScripts:
        'Für dein Konto braucht diese Seite JavaScript. Schalte es ein und versuch es noch einmal.',
    newPassword: {
        ask: {
            button: 'Link senden',
            text: 'Gib deine E-Mail-Adresse ein und fordere einen Link an, um ein neues Passwort zu wählen.',
            title: 'Passwort vergessen',
        },
        changed: 'Dein Passwort wurde geändert.',
        choose: {
            button: 'Passwort speichern',
            password: 'Neues Passwort',
            repeated: 'Neues Passwort bestätigen',
            text: 'Wähle ein neues Passwort für dein Konto.',
            title: 'Neues Passwort festlegen',
        },
        saved: {
            title: 'Passwort gespeichert',
            toAccount: 'Zu deinem Konto',
        },
        sent: 'Klick auf den Link in der E-Mail, um dein Passwort neu festzulegen. Keine E-Mail bekommen? Schau im Spam-Ordner nach. Vielleicht gibt es kein Konto mit dieser E-Mail-Adresse. Klappt es nicht, melde dich bei uns.',
        undone: {
            cancelled:
                'Die Änderung ist abgebrochen und alle Geräte sind abgemeldet. Wähle jetzt ein neues Passwort.',
            confirmed:
                'Deine E-Mail-Adresse ist bestätigt. Dein altes Passwort gilt nicht mehr. Wähle ein neues Passwort.',
            putBack:
                'Deine alte E-Mail-Adresse steht wieder in deinem Konto und alle Geräte sind abgemeldet. Wähle jetzt ein neues Passwort.',
        },
    },
    sent: {
        back: 'Zurück zur Anmeldung',
        text: 'Klick auf den Link in der E-Mail, um weiterzumachen. Keine E-Mail bekommen? Schau im Spam-Ordner nach oder melde dich bei uns.',
        title: 'Schau in deine E-Mails',
    },
    sessionEnded:
        'Du warst inzwischen abgemeldet. Melde dich an, dann geht es weiter, wo du warst.',
    title: 'Mein Konto',
};
