import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'Merhaba {name},',
    greetingWithoutName: 'Merhaba,',
    notAsked: 'Bunu sen istemedin mi? O zaman bir şey yapmana gerek yok.',
    period:
        '{unit, select, minutes {{count, plural, one {{count} dakika} other {{count} dakika}}} hours {{count, plural, one {{count} saat} other {{count} saat}}} other {{count, plural, one {{count} gün} other {{count} gün}}}}',
};
