import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'Cześć {name},',
    greetingWithoutName: 'Cześć,',
    notAsked: 'To nie Twoja prośba? Nie musisz nic robić.',
    period:
        '{unit, select, minutes {{count, plural, one {{count} minutę} few {{count} minuty} many {{count} minut} other {{count} minuty}}} hours {{count, plural, one {{count} godzinę} few {{count} godziny} many {{count} godzin} other {{count} godziny}}} other {{count, plural, one {{count} dzień} few {{count} dni} many {{count} dni} other {{count} dnia}}}}',
};
