import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'Вітаємо, {name}!',
    greetingWithoutName: 'Вітаємо!',
    notAsked: 'Ви цього не просили? Тоді нічого робити не потрібно.',
    period:
        '{unit, select, minutes {{count, plural, one {{count} хвилину} few {{count} хвилини} many {{count} хвилин} other {{count} хвилини}}} hours {{count, plural, one {{count} годину} few {{count} години} many {{count} годин} other {{count} години}}} other {{count, plural, one {{count} день} few {{count} дні} many {{count} днів} other {{count} дня}}}}',
};
