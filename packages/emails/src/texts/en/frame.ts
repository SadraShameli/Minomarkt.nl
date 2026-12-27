import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'Hi {name},',
    greetingWithoutName: 'Hi,',
    notAsked: 'Didn’t ask for this? Then you don’t have to do anything.',
    period:
        '{unit, select, minutes {{count, plural, one {{count} minute} other {{count} minutes}}} hours {{count, plural, one {{count} hour} other {{count} hours}}} other {{count, plural, one {{count} day} other {{count} days}}}}',
};
