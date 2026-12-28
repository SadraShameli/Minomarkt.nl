import type { Locale } from '@minomarkt/shared/values/locale';
import { createTranslator } from 'use-intl/core';

import { type Texts, textsIn } from '../texts/index.ts';

export function textIn<Part extends keyof Texts>(locale: Locale, part: Part) {
    return createTranslator<Texts, Part>({
        locale,
        messages: textsIn(locale),
        namespace: part,
    });
}
