import 'server-only';

import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';
import { headers } from 'next/headers';

import { LOCALE_HEADER } from './locale-header';

export async function requestLocale(): Promise<Locale> {
    return localeOr((await headers()).get(LOCALE_HEADER), DEFAULT_LOCALE);
}
