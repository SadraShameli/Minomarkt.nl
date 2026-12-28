import type { Translated } from '@minomarkt/shared/translated';

import type { link as source } from '~/lib/i18n/messages/nl/link';

export const link: Translated<typeof source> = {
    dead: {
        addressChange:
            'Dieser Link funktioniert nicht. Gib deine neue E-Mail-Adresse noch einmal ein.',
        addressChangeUsed:
            'Dieser Link wurde schon benutzt. Deine E-Mail-Adresse steht bei deinen Daten.',
        addressUndo:
            'Dieser Link funktioniert nicht. Stimmt etwas nicht? Kontaktiere uns.',
        contact: 'Kontaktiere uns',
        details: 'Zu deinen Daten',
        myAccount: 'Mein Konto',
        newPassword: 'Neues Passwort anfordern',
        other: 'Dieser Link ist ungültig oder wurde schon benutzt. Fordere einen neuen an.',
        signInExpired:
            'Dieser Anmeldelink ist abgelaufen. Fordere einen neuen an.',
        signInUnknown:
            'Dieser Anmeldelink ist ungültig oder wurde schon benutzt. Fordere einen neuen an.',
        signInUsed:
            'Dieser Anmeldelink wurde schon benutzt. Fordere einen neuen an.',
        title: 'Dieser Link funktioniert nicht',
    },
    done: {
        addressChanged: 'Deine E-Mail-Adresse wurde geändert.',
        byHand: 'Alle Geräte sind abgemeldet, aber wir konnten deine alte E-Mail-Adresse nicht wiederherstellen. Bitte kontaktiere uns.',
        copy: 'Deine Anfrage ist bestätigt. Wir mailen dir, sobald deine Kopie fertig ist.',
        erase: 'Deine Anfrage ist bestätigt. Wir löschen dein Konto und mailen dir, wenn das erledigt ist.',
        eraseLater:
            'Deine Anfrage ist bestätigt. Es läuft noch eine Bestellung. Wir löschen dein Konto, sobald sie abgeschlossen ist.',
    },
    kinds: {
        addressChange: {
            button: 'Bestätigen',
            text: 'Das wird die neue E-Mail-Adresse deines Kontos:',
            title: 'E-Mail-Adresse bestätigen',
        },
        addressUndo: {
            button: 'Das war ich nicht',
            text: 'Wir stellen deine alte E-Mail-Adresse wieder her und melden alle Geräte ab. Danach wählst du ein neues Passwort.',
            title: 'Warst du das nicht?',
        },
        claim: {
            button: 'Bestätigen',
            text: 'Wir fügen deine früheren Bestellungen deinem Konto hinzu, sobald du diese Adresse bestätigst:',
            title: 'E-Mail-Adresse bestätigen',
        },
        copy: {
            button: 'Kopie anfordern',
            text: 'Du forderst eine Kopie der Daten in deinem Konto an.',
            title: 'Kopie deiner Daten',
        },
        erase: {
            button: 'Konto löschen',
            text: 'Wir löschen dein Konto. Das lässt sich nicht rückgängig machen. Die Beträge und Gerichte deiner Bestellungen bewahren wir 7 Jahre für die Steuer auf, ohne deinen Namen und deine Kontaktdaten.',
            title: 'Konto löschen',
        },
        newAccount: {
            button: 'Konto erstellen',
            text: 'Du erstellst ein Konto für',
            title: 'Konto erstellen',
        },
        signIn: {
            button: 'Anmelden',
            text: 'Du meldest dich an als',
            title: 'Anmelden',
        },
    },
    privacy:
        'Lies in unserer <link>Datenschutzerklärung</link>, was wir mit deinen Daten machen.',
    signInFirst: {
        text: 'Du kannst deine neue E-Mail-Adresse nur bestätigen, wenn du mit dem Konto angemeldet bist, für das du die Änderung angefordert hast. Öffne diesen Link auf dem Gerät, auf dem du schon angemeldet bist. Oder melde dich hier mit deiner bisherigen E-Mail-Adresse an und klick danach noch einmal auf den Link in der E-Mail. Hast du keine Änderung angefordert? Dann musst du nichts tun. Es ändert sich nichts.',
        title: 'Melde dich zuerst an',
    },
    signingIn: 'Du wirst angemeldet',
    signingInAs: 'Du wirst als <strong>{email}</strong> angemeldet',
    toAccount: 'Zu deinem Konto',
};
