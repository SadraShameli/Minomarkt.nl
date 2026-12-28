import type { sms as source } from '@minomarkt/emails/texts/nl/sms';
import type { Translated } from '@minomarkt/shared/translated';

export const sms: Translated<typeof source> = {
    cancelled:
        'Bestellung {number} bei {shop} wurde storniert. Fragen? Ruf an: {phone}.',
    confirmed:
        'Bestellung {number} bei {shop} ist eingegangen. Abholung: {moment}. Deine Bestellung: {link}',
    delayed:
        'Deine Bestellung {number} bei {shop} dauert etwas länger. Neue Abholzeit: {time}. Sorry für die Wartezeit!',
    greeting: 'Hallo {name}!',
    greetingWithoutName: 'Hallo!',
    late: 'Die Zahlung für Bestellung {number} ist da, aber deine Abholzeit war schon vorbei. Ruf uns an: {phone}.',
    moment: '{day} um {time}',
    noMoment: 'noch offen',
    note: 'Nachricht von {shop} zu Bestellung {number}:',
    noteRest: '... Für den Rest ruf uns an: {phone}',
    ready: 'Deine Bestellung {number} bei {shop} ist fertig und abholbereit.',
    unpaid: 'Bestellung {number} wurde storniert, weil die Zahlung nicht geklappt hat. Es wurde nichts abgebucht.',
};
