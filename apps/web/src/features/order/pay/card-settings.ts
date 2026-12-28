import 'server-only';

import {
    mayLeave,
    OutsideService,
    TEST_KEY_PREFIX,
} from '@minomarkt/shared/mode';
import type { SiteSettings } from '@minomarkt/shared/shapes/site-settings';

import type { CardSettings } from './mollie-script';

export function cardSettingsOf({
    mollieProfileId,
    mollieTestMode,
}: SiteSettings['keys']): CardSettings | null {
    const isAllowed = mayLeave(
        OutsideService.Mollie,
        mollieTestMode ? TEST_KEY_PREFIX : '',
    );
    return isAllowed && mollieProfileId !== ''
        ? { profileId: mollieProfileId, testMode: mollieTestMode }
        : null;
}
