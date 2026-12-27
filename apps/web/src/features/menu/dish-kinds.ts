import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';
import type { Messages } from '~/lib/i18n/messages';

export type DishWord = keyof Messages['dish']['kinds'];

export interface DishKind {
    readonly drawing: DrawingName;
    readonly test: RegExp;
    readonly word: DishWord | null;
}

const EVERY = /./;

function kindOf(
    test: RegExp,
    drawing: DrawingName,
    word: DishWord,
): DishKind {
    return { drawing, test, word };
}

export const DISH_KINDS: Readonly<Record<CategoryKind, readonly DishKind[]>> = {
    [CategoryKind.TurkishPizza]: [
        kindOf(
            EVERY,
            DrawingName.TurkishPizza,
            'turkishPizza',
        ),
    ],
    [CategoryKind.Pizza]: [
        kindOf(EVERY, DrawingName.DishPizza, 'pizza'),
    ],
    [CategoryKind.Kapsalon]: [
        kindOf(/^kapsalon/, DrawingName.Kapsalon, 'kapsalon'),
    ],
    [CategoryKind.Platters]: [
        kindOf(/schotel/, DrawingName.DishPlatter, 'platter'),
    ],
    [CategoryKind.Salads]: [
        kindOf(EVERY, DrawingName.Salad, 'salad'),
    ],
    [CategoryKind.Wraps]: [
        kindOf(/^wrap/, DrawingName.DishWrap, 'wrap'),
        kindOf(
            EVERY,
            DrawingName.DishWrap,
            'wrapOrBun',
        ),
    ],
    [CategoryKind.Desserts]: [
        kindOf(
            /baklava/,
            DrawingName.DishBaklava,
            'baklava',
        ),
    ],
    [CategoryKind.Burgers]: [
        kindOf(/^patat-oorlog/, DrawingName.Fries, 'friesOorlog'),
        kindOf(/^patat/, DrawingName.Fries, 'fries'),
        kindOf(/wings/, DrawingName.Wings, 'wings'),
        kindOf(/nuggets/, DrawingName.Nuggets, 'nuggets'),
        kindOf(/burger/, DrawingName.Burger, 'burger'),
    ],
    [CategoryKind.Drinks]: [
        kindOf(/ayran/, DrawingName.Ayran, 'ayran'),
        kindOf(/^coca-cola/, DrawingName.Can, 'cola'),
        kindOf(EVERY, DrawingName.Can, 'drink'),
    ],
    [CategoryKind.Calzone]: [
        { drawing: DrawingName.Calzone, test: EVERY, word: null },
    ],
    [CategoryKind.Kumpir]: [
        { drawing: DrawingName.Kumpir, test: EVERY, word: null },
    ],
};
