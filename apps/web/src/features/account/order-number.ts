import { keptTogether } from '@minomarkt/shared/amounts';
import type { Locale } from '@minomarkt/shared/values/locale';

export function orderNumberText(number: string, locale: Locale): string {
    return keptTogether(`#${number}`, locale);
}
