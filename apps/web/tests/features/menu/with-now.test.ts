import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { describe, expect, it } from 'vitest';

import {
    dishWithNow,
    packageWithNow,
    type PresentAnswer,
    windowDishWithNow,
} from '~/features/menu/with-now';

const DISH = sampleDish('kapsalon', {
    choiceGroups: [
        sampleGroup('size', [sampleChoice('small'), sampleChoice('large')]),
    ],
    priceCents: 900,
});
const PACKAGE = samplePackage({ priceCents: 1980 });

function nowOf(dish: typeof DISH, offered = PACKAGE): PresentAnswer[] {
    return [
        {
            asked: [dish.id, offered.id],
            dishes: [dish],
            packages: [offered],
        },
    ];
}

const NOTHING_LEFT: readonly PresentAnswer[] = [
    { asked: null, dishes: [], packages: [] },
];

describe('price and stock now on a kept page', () => {
    it('leave the page alone when nothing changed', () => {
        expect(dishWithNow(DISH, nowOf(DISH))).toBe(DISH);
        expect(windowDishWithNow(DISH, nowOf(DISH))).toBe(DISH);
        expect(packageWithNow(PACKAGE, nowOf(DISH))).toBe(PACKAGE);
    });

    it('leave the page alone before the answer, and what was not asked', () => {
        expect(dishWithNow(DISH, [])).toBe(DISH);
        expect(
            dishWithNow(DISH, [{ asked: ['other'], dishes: [], packages: [] }]),
        ).toBe(DISH);
    });

    it('let nobody order what the shop took off', () => {
        expect(dishWithNow(DISH, NOTHING_LEFT).availability).toBe(
            DishAvailability.SoldOut,
        );
        expect(windowDishWithNow(DISH, NOTHING_LEFT).availability).toBe(
            DishAvailability.SoldOut,
        );
        expect(packageWithNow(PACKAGE, NOTHING_LEFT).available).toBe(false);
    });

    it('come over what the page holds, and the words stay', () => {
        const now = nowOf({
            ...DISH,
            availability: DishAvailability.SoldOut,
            priceCents: 1000,
        });
        expect(dishWithNow(DISH, now)).toEqual({
            ...DISH,
            availability: DishAvailability.SoldOut,
            priceCents: 1000,
        });
    });

    it('add nothing that the part does not know', () => {
        const shown = { id: DISH.id, priceCents: 900 };
        expect(
            dishWithNow(shown, nowOf({ ...DISH, priceCents: 1000 })),
        ).toEqual({ id: DISH.id, priceCents: 1000 });
    });

    it('say which choice is sold out', () => {
        const now = nowOf({
            ...DISH,
            choiceGroups: [
                sampleGroup('size', [
                    sampleChoice('small', { available: false }),
                    sampleChoice('large'),
                ]),
            ],
        });
        const [group] = windowDishWithNow(DISH, now).choiceGroups;
        expect(group?.choices.map(({ available }) => available)).toEqual([
            false,
            true,
        ]);
        expect(group?.title).toBe(DISH.choiceGroups[0]?.title);
    });

    it('give a package its price and what is off', () => {
        const now = nowOf(DISH, {
            ...PACKAGE,
            priceCents: 2100,
            unavailableDishIds: ['cola'],
        });
        const shown = packageWithNow(PACKAGE, now);
        expect(shown.priceCents).toBe(2100);
        expect(shown.unavailableDishIds).toEqual(['cola']);
        expect(shown.name).toBe(PACKAGE.name);
    });
});
