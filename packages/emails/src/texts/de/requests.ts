import type { requests as source } from '@minomarkt/emails/texts/nl/requests';
import type { Translated } from '@minomarkt/shared/translated';

export const requests: Translated<typeof source> = {
    newsletter: {
        button: 'Ja, meld mich an',
        subject: 'Bestätige deine Newsletter-Anmeldung',
        text: 'Schön, dass du unseren Newsletter möchtest! Klick auf den Knopf, um deine Anmeldung zu bestätigen.',
        title: 'Nur noch ein Klick',
    },
    received: {
        closing: 'Viele Grüße',
        preview: 'Danke für deine Nachricht an {shop}.',
        subject: 'Deine Nachricht ist da',
        text: 'Danke für deine Nachricht an {shop}. Sie ist gut angekommen und wir melden uns so schnell wie möglich bei dir.',
    },
};
