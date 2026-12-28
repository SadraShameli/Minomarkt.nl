import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: '{dish} bewerten',
    google: 'Magst du deine Erfahrung auch auf Google teilen? So finden uns andere leichter.',
    googleButton: 'Auf Google bewerten',
    question: 'Sagst du uns, wie du es fandest?',
    stop: 'Du bekommst diese E-Mail, weil du bei uns eine Bestellung abgeholt hast. Keine Bitten um Bewertungen mehr? <link>Abmelden</link>',
    subject: 'Wie hat dir Bestellung {number} geschmeckt?',
    text: 'Danke, dass du bei uns bestellt hast. Wir sind gespannt, wie es dir geschmeckt hat.',
};
