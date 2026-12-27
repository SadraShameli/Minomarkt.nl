import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'سلام {name}،',
    greetingWithoutName: 'سلام،',
    notAsked: 'شما این را نخواسته‌اید؟ پس لازم نیست کاری بکنید.',
    period: '{unit, select, minutes {{count, plural, one {{count} دقیقه} other {{count} دقیقه}}} hours {{count, plural, one {{count} ساعت} other {{count} ساعت}}} other {{count, plural, one {{count} روز} other {{count} روز}}}}',
};
