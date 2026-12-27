import type { frame as source } from '@minomarkt/emails/texts/nl/frame';
import type { Translated } from '@minomarkt/shared/translated';

export const frame: Translated<typeof source> = {
    greeting: 'مرحبًا {name}،',
    greetingWithoutName: 'مرحبًا،',
    notAsked: 'لم تطلب هذا؟ إذن لا داعي لفعل أي شيء.',
    period:
        '{unit, select, minutes {{count, plural, zero {{count} دقيقة} one {دقيقة واحدة} two {دقيقتين} few {{count} دقائق} many {{count} دقيقة} other {{count} دقيقة}}} hours {{count, plural, zero {{count} ساعة} one {ساعة واحدة} two {ساعتين} few {{count} ساعات} many {{count} ساعة} other {{count} ساعة}}} other {{count, plural, zero {{count} يوم} one {يوم واحد} two {يومين} few {{count} أيام} many {{count} يومًا} other {{count} يوم}}}}',
};
