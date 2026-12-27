import * as z from 'zod';

import { DEFAULT_LOCALE, Locale } from '../values/locale.ts';

export const StoredLocale = z
    .enum(Locale)
    .default(DEFAULT_LOCALE)
    .catch(DEFAULT_LOCALE);
