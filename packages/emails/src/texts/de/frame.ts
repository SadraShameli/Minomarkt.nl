import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'Hallo {name},',
    greetingWithoutName: 'Hallo,',
    notAsked: 'Hast du das nicht angefordert? Dann musst du nichts tun.',
    period:
        '{unit, select, minutes {{count, plural, one {{count} Minute} other {{count} Minuten}}} hours {{count, plural, one {{count} Stunde} other {{count} Stunden}}} other {{count, plural, one {{count} Tag} other {{count} Tage}}}}',
};
