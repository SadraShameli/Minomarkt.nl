import { isolated } from '@minomarkt/shared/isolated';
import type { Locale } from '@minomarkt/shared/values/locale';

export function orderNumberText(number: string, locale: Locale): string {
    return isolated(`#${number}`, locale);
}
