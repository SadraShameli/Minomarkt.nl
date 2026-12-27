import { ConsentKind } from '@minomarkt/shared/values/people';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as choice from '~/features/consent/choice';
import { earlyScript, type EarlySettings } from '~/features/measuring/early';
import {
    isPrivateAddress,
    PRIVATE_PARAMETERS,
    PRIVATE_PATHS,
} from '~/features/measuring/private-address';

const MOMENT = '2026-12-26T10:00:00.000Z';
const OPT_OUT = 'ga-disable-G-INVENTED1';
const SITE = 'https://shop.example.test';
const settings: EarlySettings = {
    choiceCookie: choice.CHOICE_COOKIE,
    choiceRevision: choice.CHOICE_REVISION,
    measurementId: 'G-INVENTED1',
    oldChoiceCookie: choice.OLD_CHOICE_COOKIE,
    oldChoiceSeparator: choice.OLD_CHOICE_SEPARATOR,
    oldChoiceVersion: choice.OLD_CHOICE_VERSION,
    privateParameters: PRIVATE_PARAMETERS,
    privatePaths: PRIVATE_PATHS,
};

function saved(categories: readonly string[], changed: object = {}): string {
    const value = {
        categories: ['functional', ...categories],
        consentId: 'invented-choice',
        consentTimestamp: MOMENT,
        lastConsentTimestamp: MOMENT,
        revision: choice.CHOICE_REVISION,
        ...changed,
    };
    return `mino_cookies=${encodeURIComponent(JSON.stringify(value))}`;
}

function visit(cookie: string, address = '/') {
    const page: Record<string, unknown> & { dataLayer?: ArrayLike<unknown>[] } =
        { location: new URL(address, SITE) };
    const run = new Function('window', 'document', earlyScript(settings));
    Reflect.apply(run, undefined, [page, { cookie }]);
    const commands = (page.dataLayer ?? []).map((command) =>
        Array.from(command),
    );
    return { commands, page };
}

beforeEach(() => {
    choice.holdConsent(null);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the script before everything', () => {
    it.each([
        ['nothing chosen', '', 'granted', 'denied'],
        [
            'a yes to both',
            saved(['statistics', 'marketing']),
            'granted',
            'granted',
        ],
        ['only statistics', saved(['statistics']), 'granted', 'denied'],
        ['only marketing', saved(['marketing']), 'denied', 'granted'],
        ['a refusal', saved([]), 'denied', 'denied'],
        ['a refusal in the old shop', 'mino_consent=1', 'denied', 'denied'],
    ])('gives seven signals with %s', (_, cookie, analytics, ads) => {
        const { commands, page } = visit(cookie);
        expect(commands).toEqual([
            [
                'consent',
                'default',
                {
                    ad_personalization: ads,
                    ad_storage: ads,
                    ad_user_data: ads,
                    analytics_storage: analytics,
                    functionality_storage: 'granted',
                    personalization_storage: ads,
                    security_storage: 'granted',
                },
            ],
        ]);
        expect(page[OPT_OUT]).toBe(analytics === 'denied' ? true : undefined);
    });

    it.each([
        '',
        saved(['statistics']),
        saved(['marketing']),
        saved([], { revision: 99 }),
        saved([], { consentId: '' }),
        saved([], { consentTimestamp: 'soon' }),
        'mino_cookies=%7Bbroken',
        'mino_cookies=%E0%A4%A; mino_consent=1',
        'mino_consent=2',
        'mino_consent=1.statistics.marketing',
        `mino_consent=1; ${saved(['statistics'])}`,
    ])('reads the choice as the rest of the site does: %s', (cookie) => {
        const consent = choice.readConsent(cookie);
        const signals = visit(cookie).commands[0]?.[2];
        expect(signals).toMatchObject({
            ad_storage: choice.isAllowed(ConsentKind.Marketing, consent)
                ? 'granted'
                : 'denied',
            analytics_storage: choice.runsUntilRefused(
                ConsentKind.Statistics,
                consent,
            )
                ? 'granted'
                : 'denied',
        });
    });

    it.each([
        '/',
        '/afrekenen/',
        '/afrekenen/order-received/12/',
        '/account/link',
        '/menu/?key=invented',
        '/menu/?utm_source=qr',
    ])('knows whether %s is private', (address) => {
        expect(visit('', address).page.isPrivateLanding).toBe(
            isPrivateAddress(address),
        );
    });

    it('cannot be ended by a text in it', () => {
        const script = earlyScript({
            ...settings,
            measurementId: '</script><p>',
        });
        expect(script).not.toContain('</script>');
    });
});
