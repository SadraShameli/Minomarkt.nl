import { requiredChoicesCents } from '@minomarkt/money';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import {
    ChoiceKind,
    DishAvailability,
    DishUnit,
} from '@minomarkt/shared/values/catalogue';

export function makeDish(id: string, values: Partial<Dish> = {}): Dish {
    return {
        id,
        googleId: id,
        address: id,
        name: id,
        text: '',
        photo: null,
        categoryIds: [],
        priceCents: 1000,
        priceFrom: false,
        requiredCents: requiredChoicesCents(values.choiceGroups ?? []),
        offer: null,
        unit: DishUnit.Piece,
        depositCents: 0,
        labels: [],
        terms: [],
        availability: DishAvailability.Available,
        preorder: null,
        hasChoices: false,
        onePerOrder: false,
        hiddenFromList: false,
        rating: null,
        position: 0,
        description: '',
        textIsIngredients: false,
        descriptionIsIngredients: false,
        usage: '',
        photos: [],
        tags: [],
        choiceGroups: [],
        productNumber: null,
        weightGrams: null,
        stock: null,
        packaged: null,
        vatClass: null,
        relatedTitle: '',
        relatedText: '',
        relatedButton: null,
        extraDishIds: [],
        salesRank: null,
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        ...values,
    };
}

export function makeChoice(id: string, values: Partial<Choice> = {}): Choice {
    return {
        id,
        label: id,
        text: '',
        priceCents: 0,
        startAnswer: false,
        available: true,
        stock: null,
        allergens: [],
        ingredientId: null,
        position: 0,
        ...values,
    };
}

export function makeGroup(
    id: string,
    values: Partial<ChoiceGroup> = {},
): ChoiceGroup {
    return {
        id,
        title: id,
        helpText: '',
        kind: ChoiceKind.Single,
        required: false,
        minimum: 0,
        maximum: 0,
        shownWhen: null,
        isSize: false,
        choices: [makeChoice(`${id}-1`), makeChoice(`${id}-2`)],
        position: 0,
        ...values,
    };
}
