import { ConsentKind, MeasuringChoice } from '@minomarkt/shared/values/people';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    CHOICE_REVISION,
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
const MOMENT = '2026-12-26T10:00:00.000Z';

function saved(categories: readonly string[], changed: object = {}): string {
    const value = {
        categories: ['functional', ...categories],
        consentId: 'invented-choice',
        consentTimestamp: MOMENT,
        lastConsentTimestamp: MOMENT,
        revision: CHOICE_REVISION,
        ...changed,
    };
    return `mino_cookies=${encodeURIComponent(JSON.stringify(value))}`;
}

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
        expect(readChoice(`other=1; ${saved(kinds)}`)).toEqual(choice);
    });

    it.each([
        ['another version', saved([Statistics], { revision: 99 })],
        ['no number', saved([Statistics], { consentId: '' })],
        ['no moment', saved([Statistics], { consentTimestamp: 'soon' })],
        ['broken text', 'mino_cookies=%7Bbroken'],
        ['a broken code', 'mino_cookies=%E0%A4%A'],
        ['nothing', ''],
    ])('is not chosen with %s', (_, cookies) => {
        expect(readChoice(cookies)).toBeNull();
    });
});

describe('the choice of the old shop', () => {
    it.each([
        ['1', { statistics: false, marketing: false }],
        ['1.statistics', { statistics: true, marketing: false }],
        ['1.marketing', { statistics: false, marketing: true }],
        ['1.statistics.marketing', { statistics: true, marketing: true }],
        ['2.statistics', null],
        ['', null],
    ])('reads %s', (value, choice) => {
        expect(readChoice(`mino_consent=${value}`)).toEqual(choice);
    });

    it('does not count next to a new one', () => {
        const cookies = `mino_consent=1.statistics; ${saved([])}`;
        expect(readChoice(cookies)).toEqual({
            statistics: false,
            marketing: false,
        });
    });

    it('does not answer for a new one of another version', () => {
        const outdated = saved([], { revision: 99 });
        expect(readChoice(`mino_consent=1; ${outdated}`)).toBeNull();
    });
});

describe('the four questions', () => {
    it('tells not chosen, yes and refused apart', () => {
        const nothing = readConsent('');
        expect(nothing).toEqual(NOTHING_CHOSEN);
        expect(runsUntilRefused(Statistics, nothing)).toBe(true);
        expect(isAllowed(Statistics, nothing)).toBe(false);
        expect(isAllowed(Marketing, nothing)).toBe(false);

        const yes = readConsent(saved([Statistics]));
        expect(yes.statistics).toBe(MeasuringChoice.Yes);
        expect(runsUntilRefused(Statistics, yes)).toBe(true);
        expect(isAllowed(Statistics, yes)).toBe(true);

        const refused = readConsent(saved([]));
        expect(refused.statistics).toBe(MeasuringChoice.Refused);
        expect(runsUntilRefused(Statistics, refused)).toBe(false);
        expect(isAllowed(Statistics, refused)).toBe(false);
    });

    it.each([
        ['', false],
        ['mino_map=1', true],
        ['mino_map=0', false],
        [saved([Marketing]), true],
        [`${saved([])}; mino_map=1`, true],
    ])('allows the map with %s: %s', (cookies, isOpen) => {
        expect(isMapAllowed(readConsent(cookies))).toBe(isOpen);
    });
});

describe('the present choice', () => {
    it('comes from the browser, or from this page when nothing is kept', () => {
        vi.stubGlobal('document', { cookie: saved([Statistics]) });
        expect(currentConsent().statistics).toBe(MeasuringChoice.Yes);
        holdConsent({
            ...NOTHING_CHOSEN,
            statistics: MeasuringChoice.Refused,
        });
        expect(runsUntilRefused(Statistics)).toBe(false);
    });
});
