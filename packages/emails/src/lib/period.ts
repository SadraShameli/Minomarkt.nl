import { periodOf } from '@minomarkt/shared/link-validity';
import type { Locale } from '@minomarkt/shared/values/locale';

import { textIn } from './text-in.ts';

export function periodText(minutes: number, locale: Locale): string {
    return textIn(locale, 'frame')('period', { ...periodOf(minutes) });
}
