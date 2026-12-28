import { localizedPath } from '@minomarkt/shared/locale-path';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { ConsentKind } from '@minomarkt/shared/values/people';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as choice from '~/features/consent/choice';
import { earlyScript, type EarlySettings } from '~/features/measuring/early';
import {
    isPrivateAddress,
    PRIVATE_PARAMETERS,
    PRIVATE_PATHS,
} from '~/features/measuring/private-address';

const OPT_OUT = 'ga-disable-G-INVENTED1';
const SITE = 'https://shop.example.test';
const settings: EarlySettings = {
    choiceCookie: choice.CHOICE_COOKIE,
    choiceRevision: choice.CHOICE_REVISION,
    measurementId: 'G-INVENTED1',
    privateParameters: PRIVATE_PARAMETERS,
    privatePaths: PRIVATE_PATHS,
};

function visit(cookie: string, address = '/', locale: Locale = Locale.Dutch) {
    const page: Record<string, unknown> & { dataLayer?: ArrayLike<unknown>[] } =
        { location: new URL(address, SITE) };
    const script = earlyScript({
        ...settings,
        privatePaths: PRIVATE_PATHS.map((path) => localizedPath(path, locale)),
    });
    const run = new Function('window', 'document', script);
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
            choiceCookie(['statistics', 'marketing']),
            'granted',
            'granted',
        ],
        ['only statistics', choiceCookie(['statistics']), 'granted', 'denied'],
        ['only marketing', choiceCookie(['marketing']), 'denied', 'granted'],
        ['a refusal', choiceCookie([]), 'denied', 'denied'],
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
        choiceCookie(['statistics']),
        choiceCookie(['marketing']),
        choiceCookie([], { revision: 99 }),
        choiceCookie([], { consentId: '' }),
        choiceCookie([], { consentTimestamp: 'soon' }),
        'mino_cookies=%7Bbroken',
        'mino_cookies=%E0%A4%A',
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
        '/afrekenen/bestelling-ontvangen/12/',
        '/account/link',
        '/menu/?code=invented',
        '/menu/?utm_source=qr',
    ])('knows whether %s is private', (address) => {
        expect(visit('', address).page.isPrivateLanding).toBe(
            isPrivateAddress(address),
        );
    });

    it.each(LOCALES)('knows every private address in %s', (locale) => {
        for (const path of PRIVATE_PATHS) {
            const address = localizedPath(path, locale);
            expect(isPrivateAddress(address)).toBe(true);
            expect(visit('', address, locale).page.isPrivateLanding).toBe(true);
        }
        const menu = localizedPath('/menu/', locale);
        expect(visit('', menu, locale).page.isPrivateLanding).toBe(false);
    });

    it('cannot be ended by a text in it', () => {
        const script = earlyScript({
            ...settings,
            measurementId: '</script><p>',
        });
        expect(script).not.toContain('</script>');
    });
});
