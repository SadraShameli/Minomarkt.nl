import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { choiceCookie } from '@minomarkt/web/tests/cookies';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    currentConsent,
    holdConsent,
    isAllowed,
    isMapAllowed,
    NOTHING_CHOSEN,
    readChoice,
    readConsent,
    runsUntilRefused,
} from '~/features/consent/choice';

const { Marketing, Statistics } = ConsentKind;

afterEach(() => {
    holdConsent(null);
    vi.unstubAllGlobals();
});

describe('the saved choice', () => {
    it.each([
        [[], { statistics: false, marketing: false }],
        [[Statistics], { statistics: true, marketing: false }],
        [[Marketing], { statistics: false, marketing: true }],
        [[Statistics, Marketing], { statistics: true, marketing: true }],
    ])('reads %j', (kinds, choice) => {
        expect(readChoice(`other=1; ${choiceCookie(kinds)}`)).toEqual(choice);
    });

    it.each([
        ['another version', choiceCookie([Statistics], { revision: 99 })],
        ['no number', choiceCookie([Statistics], { consentId: '' })],
        ['no moment', choiceCookie([Statistics], { consentTimestamp: 'soon' })],
        ['broken text', 'mino_cookies=%7Bbroken'],
        ['a broken code', 'mino_cookies=%E0%A4%A'],
        ['nothing', ''],
    ])('is not chosen with %s', (_, cookies) => {
        expect(readChoice(cookies)).toBeNull();
    });
});

describe('the four questions', () => {
    it('tells not chosen, yes and refused apart', () => {
        const nothing = readConsent('');
        expect(nothing).toEqual(NOTHING_CHOSEN);
        expect(runsUntilRefused(Statistics, nothing)).toBe(true);
        expect(isAllowed(Statistics, nothing)).toBe(false);
        expect(isAllowed(Marketing, nothing)).toBe(false);

        const yes = readConsent(choiceCookie([Statistics]));
        expect(yes.statistics).toBe(MeasuringChoice.Yes);
        expect(runsUntilRefused(Statistics, yes)).toBe(true);
        expect(isAllowed(Statistics, yes)).toBe(true);

        const refused = readConsent(choiceCookie([]));
        expect(refused.statistics).toBe(MeasuringChoice.Refused);
        expect(runsUntilRefused(Statistics, refused)).toBe(false);
        expect(isAllowed(Statistics, refused)).toBe(false);
    });

    it.each([
        ['', false],
        ['mino_show_map=1', true],
        ['mino_show_map=0', false],
        [choiceCookie([Marketing]), true],
        [`${choiceCookie([])}; mino_show_map=1`, true],
    ])('allows the map with %s: %s', (cookies, isOpen) => {
        expect(isMapAllowed(readConsent(cookies))).toBe(isOpen);
    });
});

describe('the present choice', () => {
    it('comes from the browser, or from this page when nothing is kept', () => {
        vi.stubGlobal('document', { cookie: choiceCookie([Statistics]) });
        expect(currentConsent().statistics).toBe(MeasuringChoice.Yes);
        holdConsent({
            ...NOTHING_CHOSEN,
            statistics: MeasuringChoice.Refused,
        });
        expect(runsUntilRefused(Statistics)).toBe(false);
    });
});
