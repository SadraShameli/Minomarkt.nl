import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';

export interface DishKind {
    readonly drawing: DrawingName;
    readonly test: RegExp;
    readonly words: { readonly many: string; readonly one: string } | null;
}

const EVERY = /./;

function kindOf(
    test: RegExp,
    drawing: DrawingName,
    one: string,
    many = one,
): DishKind {
    return { drawing, test, words: { many, one } };
}

export const DISH_KINDS: Readonly<Record<CategoryKind, readonly DishKind[]>> = {
    [CategoryKind.TurkishPizza]: [
        kindOf(
            EVERY,
            DrawingName.TurkishPizza,
            'Turkse pizza',
            'Turkse pizza’s',
        ),
    ],
    [CategoryKind.Pizza]: [
        kindOf(EVERY, DrawingName.DishPizza, 'pizza', 'pizza’s'),
    ],
    [CategoryKind.Kapsalon]: [
        kindOf(/^kapsalon/, DrawingName.Kapsalon, 'kapsalon', 'kapsalons'),
    ],
    [CategoryKind.Platters]: [
        kindOf(/schotel/, DrawingName.DishPlatter, 'schotel', 'schotels'),
    ],
    [CategoryKind.Salads]: [
        kindOf(EVERY, DrawingName.Salad, 'salade', 'salades'),
    ],
    [CategoryKind.Wraps]: [
        kindOf(/^wrap/, DrawingName.DishWrap, 'wrap', 'wraps'),
        kindOf(
            EVERY,
            DrawingName.DishWrap,
            'wrap of broodje',
            'wraps of broodjes',
        ),
    ],
    [CategoryKind.Desserts]: [
        kindOf(
            /baklava/,
            DrawingName.DishBaklava,
            'portie baklava',
            'porties baklava',
        ),
    ],
    [CategoryKind.Burgers]: [
        kindOf(/^patat-oorlog/, DrawingName.Fries, 'patat oorlog'),
        kindOf(/^patat/, DrawingName.Fries, 'patat'),
        kindOf(/wings/, DrawingName.Wings, 'wings'),
        kindOf(/nuggets/, DrawingName.Nuggets, 'kipnuggets'),
        kindOf(/burger/, DrawingName.Burger, 'burger', 'burgers'),
    ],
    [CategoryKind.Drinks]: [
        kindOf(/ayran/, DrawingName.Ayran, 'ayran'),
        kindOf(/^coca-cola/, DrawingName.Can, 'cola'),
        kindOf(EVERY, DrawingName.Can, 'drank', 'dranken'),
    ],
    [CategoryKind.Calzone]: [
        { drawing: DrawingName.Calzone, test: EVERY, words: null },
    ],
    [CategoryKind.Kumpir]: [
        { drawing: DrawingName.Kumpir, test: EVERY, words: null },
    ],
};
