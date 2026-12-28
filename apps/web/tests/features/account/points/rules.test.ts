import { Locale } from '@minomarkt/shared/values/locale';
import { PointsExpiry, PointsMaximum } from '@minomarkt/shared/values/order';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    conditionsText,
    earningText,
    goalText,
    pointsSteps,
} from '~/features/account/points/rules';

import { POINTS } from './points-settings';

const nl = Locale.Dutch;
const t = translatorIn(nl, 'account');

const REVERSAL =
    'Wordt een bestelling geannuleerd of terugbetaald, dan draaien we de punten terug.';

const MAXIMUMS = [
    ['none', PointsMaximum.None, 0, '€2,50 ', '€3,00 '],
    ['fixed', PointsMaximum.Fixed, 200, '€2,00 ', '€2,00 '],
    ['percent', PointsMaximum.Percent, 20, '', null],
] as const;

const EXPIRIES = [
    [PointsExpiry.Never, 30, 'Je punten vervallen niet.'],
    [
        PointsExpiry.Rolling,
        30,
        'Je punten vervallen 30 dagen nadat je ze hebt gespaard.',
    ],
    [
        PointsExpiry.Rolling,
        1,
        'Je punten vervallen 1 dag nadat je ze hebt gespaard.',
    ],
    [
        PointsExpiry.Inactivity,
        30,
        'Je punten vervallen na 30 dagen zonder nieuwe punten of korting.',
    ],
    [
        PointsExpiry.Inactivity,
        1,
        'Je punten vervallen na 1 dag zonder nieuwe punten of korting.',
    ],
] as const;

describe('earning', () => {
    it.each([
        [1, 'Je spaart 1 punt per €1.'],
        [2, 'Je spaart 2 punten per €1.'],
        [1.5, 'Je spaart 1,5 punten per €1.'],
    ])('at a rate of %d', (earnRate, text) => {
        expect(earningText(t, { ...POINTS, earnRate }, nl)).toBe(text);
    });
});

describe.each(MAXIMUMS)(
    'with the maximum %s',
    (_, maximumKind, maximumValue, reward, discount) => {
        const settings = { ...POINTS, maximumKind, maximumValue };

        it('says what is missing', () => {
            expect(goalText(t, 38, settings, nl)).toBe(
                `Nog 12 punten tot ${reward}korting.`,
            );
            expect(goalText(t, 49, settings, nl)).toBe(
                `Nog 1 punt tot ${reward}korting.`,
            );
        });

        it('says what can be had now', () => {
            expect(goalText(t, 60, settings, nl)).toBe(
                discount === null
                    ? 'Je hebt genoeg punten voor korting. Wissel ze in bij het afrekenen.'
                    : `Je kunt nu ${discount}korting inwisselen bij het afrekenen.`,
            );
        });

        it('explains redeeming', () => {
            expect(pointsSteps(t, settings, nl).at(2)?.text).toBe(
                `Vanaf 50 punten krijg je ${reward}korting. Elk punt is €0,05 waard. Je wisselt ze in bij het afrekenen.`,
            );
        });

        it.each(EXPIRIES)(
            'explains the expiry %s of %i days',
            (expiry, expiryDays, text) => {
                const rules = { ...settings, expiry, expiryDays };
                expect(conditionsText(t, rules, null, nl)).toBe(
                    `${text} ${REVERSAL}`,
                );
                expect(
                    conditionsText(
                        t,
                        { ...rules, reverseOnCancel: false },
                        null,
                        nl,
                    ),
                ).toBe(text);
            },
        );
    },
);

describe('the rest of the rules', () => {
    it('names the next date', () => {
        const settings = {
            ...POINTS,
            expiry: PointsExpiry.Rolling,
            reverseOnCancel: false,
        };
        expect(
            conditionsText(t, settings, { day: '2027-03-02', points: 12 }, nl),
        ).toBe(
            'Je punten vervallen 365 dagen nadat je ze hebt gespaard. 12 punten vervallen op 2 maart 2027.',
        );
        expect(
            conditionsText(t, settings, { day: '2027-03-02', points: 1 }, nl),
        ).toContain('1 punt vervalt op 2 maart 2027.');
    });

    it('leaves the minimum out when there is none', () => {
        expect(
            pointsSteps(t, { ...POINTS, minimumPoints: 0 }, nl).at(2)?.text,
        ).toBe('Elk punt is €0,05 waard. Je wisselt ze in bij het afrekenen.');
    });

    it('shows parts of a cent in the value of a point', () => {
        expect(
            pointsSteps(t, { ...POINTS, pointValueHundredths: 125 }, nl).at(2)
                ?.text,
        ).toContain('Elk punt is €0,0125 waard.');
    });

    it('says nothing about redeeming when that is not possible', () => {
        const settings = { ...POINTS, pointValueHundredths: 0 };
        expect(goalText(t, 60, settings, nl)).toBeNull();
        expect(pointsSteps(t, settings, nl)).toHaveLength(2);
    });

    it('promises nothing at an empty or negative balance', () => {
        const settings = { ...POINTS, minimumPoints: 0 };
        expect(goalText(t, 0, settings, nl)).toBeNull();
        expect(goalText(t, -4, POINTS, nl)).toBe(
            'Nog 54 punten tot €2,50 korting.',
        );
    });
});
