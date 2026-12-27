import type { Locale } from '@minomarkt/shared/values/locale';

import type { Messages } from './messages';

declare module 'next-intl' {
    interface AppConfig {
        Locale: Locale;
        Messages: Messages;
    }
}
