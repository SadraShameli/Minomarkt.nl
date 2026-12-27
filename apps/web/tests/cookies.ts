import type { ConsentKind } from '@minomarkt/shared/values/people';

import { CHOICE_COOKIE, CHOICE_REVISION } from '~/features/consent/choice';
import {
    UNTIL_BROWSER_CLOSES,
    writeCookie,
} from '~/features/consent/write-cookie';

const CHOSEN_AT = '2026-12-26T10:00:00.000Z';

export function choiceCookie(
    kinds: readonly ConsentKind[],
    changed: object = {},
): string {
    const choice = {
        categories: ['functional', ...kinds],
        consentId: 'invented-choice',
        consentTimestamp: CHOSEN_AT,
        lastConsentTimestamp: CHOSEN_AT,
        revision: CHOICE_REVISION,
        ...changed,
    };
    return `${CHOICE_COOKIE}=${encodeURIComponent(JSON.stringify(choice))}`;
}

export function setCookies(...cookies: readonly string[]): void {
    for (const cookie of cookies) {
        const end = cookie.indexOf('=');
        writeCookie(
            cookie.slice(0, end),
            cookie.slice(end + 1),
            UNTIL_BROWSER_CLOSES,
        );
    }
}

export function clearCookies(): void {
    for (const cookie of document.cookie.split(';')) {
        writeCookie(cookie.split('=')[0]?.trim() ?? '', '', -1);
    }
}
