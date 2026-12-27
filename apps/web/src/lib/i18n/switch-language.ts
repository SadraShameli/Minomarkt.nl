import type { Locale } from '@minomarkt/shared/values/locale';

import { languageSwitchUrl } from './language-switch-url';

export function switchLanguage(
    current: Locale,
    next: Locale,
    address: Parameters<typeof languageSwitchUrl>[0],
): void {
    if (next !== current) {
        window.location.assign(languageSwitchUrl(address, next));
    }
}
