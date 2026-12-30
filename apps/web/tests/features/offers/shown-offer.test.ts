import type { DatedOffer } from '@minomarkt/shared/shapes/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    makeDish,
    MENU,
} from '@minomarkt/web/tests/features/menu/catalogue/examples';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings/names';
import { rangeText, validText, whenText } from '~/features/offers/offer-texts';
import {
    comingOffers,
    OfferPeriod,
    periodOf,
    runningOffers,
    shownOffers,
    welcomeDrawing,
} from '~/features/offers/shown-offer';

const NOW = new Date('2027-01-05T12:00:00.000Z');
const DAY = {
    endsAt: '2027-01-05T23:00:00.000Z',
    startsAt: '2027-01-04T23:00:00.000Z',
};
const WEEK = {
    endsAt: '2027-01-10T23:00:00.000Z',
    startsAt: '2026-12-29T22:48:09.649Z',
};
const MONTH = {
    endsAt: '2027-01-31T23:00:00.000Z',
    startsAt: '2026-12-31T23:00:00.000Z',
};
const NEXT_WEEK = {
    endsAt: '2027-01-17T23:00:00.000Z',
    startsAt: '2027-01-10T23:00:00.000Z',
};
const OVER_THE_MONTH = {
    endsAt: '2027-02-02T23:00:00.000Z',
    startsAt: '2027-01-27T23:00:00.000Z',
};

function offered(dishId: string, values: Partial<DatedOffer> = {}): DatedOffer {
    return { dishId, priceCents: 765, wasCents: 850, ...WEEK, ...values };
}

function show(...offers: DatedOffer[]) {
    const dishes = [...new Set(offers.map(({ dishId }) => dishId))].map((id) =>
        makeDish(id, { requiredCents: 0 }),
    );
    return shownOffers({ ...MENU, dishes, offers }, NOW);
}

describe('the period of an offer', () => {
    it.each([
        ['one day', DAY, OfferPeriod.Day],
        ['a longer first week', WEEK, OfferPeriod.Week],
        ['a month', MONTH, OfferPeriod.Month],
        ['no end', { ...WEEK, endsAt: null }, OfferPeriod.Month],
    ])('follows from its days: %s', (_, days, period) => {
        expect(periodOf(days)).toBe(period);
    });
});

describe('the offers a visitor sees', () => {
    it('are of dishes that stand on the site and are not over', () => {
        const hidden = makeDish('hidden', { hiddenFromList: true });
        const shown = shownOffers(
            {
                ...MENU,
                dishes: [hidden, makeDish('over')],
                offers: [
                    offered('hidden'),
                    offered('gone'),
                    offered('over', { endsAt: '2027-01-05T11:59:00.000Z' }),
                ],
            },
            NOW,
        );
        expect(shown).toEqual([]);
    });

    it('come with the price of the cheapest required choice', () => {
        const [shown] = shownOffers(
            {
                ...MENU,
                dishes: [makeDish('dish', { requiredCents: 150 })],
                offers: [offered('dish')],
            },
            NOW,
        );
        expect(shown).toMatchObject({
            percentHundredths: 800,
            priceCents: 915,
            wasCents: 1000,
        });
    });

    it('name no percentage without an old price', () => {
        const [shown] = show(offered('dish', { wasCents: null }));
        expect(shown?.percentHundredths).toBeNull();
    });

    it('stand from day to month, and the coming ones apart', () => {
        const all = show(
            offered('month', MONTH),
            offered('week'),
            offered('day', DAY),
            offered('next', NEXT_WEEK),
        );
        expect(runningOffers(all).map(({ dish }) => dish.id)).toEqual([
            'day',
            'week',
            'month',
        ]);
        expect(comingOffers(all).map(({ dish }) => dish.id)).toEqual(['next']);
    });
});

describe('the coming offers', () => {
    it('are the next of a day, a week and a month before more of the same', () => {
        const day = (number: number) =>
            offered(`day-${number}`, {
                endsAt: `2027-01-0${number}T23:00:00.000Z`,
                startsAt: `2027-01-0${number - 1}T23:00:00.000Z`,
            });
        const nextMonth = offered('month', {
            endsAt: '2027-02-28T23:00:00.000Z',
            startsAt: '2027-01-31T23:00:00.000Z',
        });
        const names = (...offers: DatedOffer[]) =>
            comingOffers(show(...offers)).map(({ dish }) => dish.id);
        expect(
            names(
                day(6),
                day(7),
                day(8),
                offered('week', NEXT_WEEK),
                nextMonth,
            ),
        ).toEqual(['day-6', 'week', 'month']);
        expect(names(day(6), day(7), day(8), day(9))).toEqual([
            'day-6',
            'day-7',
            'day-8',
        ]);
    });
});

describe('the drawing of the welcome offer', () => {
    it('is not that of another plate on the table', () => {
        const [burger] = show(offered('burger'));
        expect(welcomeDrawing([])).toBe(DrawingName.Burger);
        expect(
            burger &&
                welcomeDrawing([{ ...burger, drawing: DrawingName.Burger }]),
        ).toBe(DrawingName.DishPizza);
    });
});

describe('the days of an offer in words', () => {
    const t = translatorIn(Locale.Dutch, 'offers');
    const words = (days: Partial<DatedOffer>) => {
        const [shown] = show(offered('dish', days));
        return shown === undefined
            ? []
            : [whenText, rangeText, validText].map((text) =>
                  text(shown, t, Locale.Dutch),
              );
    };

    it.each([
        ['today', DAY, ['Vandaag', 'Vandaag', 'Alleen vandaag.']],
        [
            'this week',
            WEEK,
            ['Deze week', 'Deze week', 'Geldig t/m zondag 10 januari.'],
        ],
        [
            'next week',
            NEXT_WEEK,
            ['Vanaf 11 januari', '11 t/m 17 januari', '11 t/m 17 januari'],
        ],
        [
            'over the end of a month',
            OVER_THE_MONTH,
            [
                'Vanaf 28 januari',
                '28 januari t/m 2 februari',
                '28 januari t/m 2 februari',
            ],
        ],
        [
            'without an end',
            { ...WEEK, endsAt: null },
            ['Deze maand', 'Deze maand', ''],
        ],
    ])('are said for %s', (_, days, texts) => {
        expect(words(days)).toEqual(texts);
    });
});
