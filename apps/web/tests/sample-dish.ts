import { requiredChoicesCents } from '@minomarkt/money';
import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import type { Choice, ChoiceGroup } from '@minomarkt/shared/shapes/choices';
import {
    ChoiceKind,
    DishAvailability,
    DishUnit,
    PriceRule,
} from '@minomarkt/shared/values/catalogue';

export function sampleChoice(
    id: string,
    changes: Partial<Choice> = {},
): Choice {
    return {
        allergens: [],
        available: true,
        id,
        ingredientId: null,
        label: id,
        position: 0,
        priceCents: 0,
        startAnswer: false,
        stock: null,
        text: '',
        ...changes,
    };
}

export function sampleGroup(
    id: string,
    choices: Choice[],
    changes: Partial<ChoiceGroup> = {},
): ChoiceGroup {
    return {
        choices,
        helpText: '',
        id,
        isSize: false,
        kind: ChoiceKind.Single,
        maximum: 0,
        minimum: 0,
        position: 0,
        required: true,
        shownWhen: null,
        title: id,
        ...changes,
    };
}

export function sampleDish(id: string, changes: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        categoryIds: [],
        choiceGroups: [],
        depositCents: 0,
        description: '',
        extraDishIds: [],
        googleId: id,
        hasChoices: (changes.choiceGroups ?? []).length > 0,
        hiddenFromList: false,
        id,
        labels: [],
        name: id,
        offer: null,
        onePerOrder: false,
        packaged: null,
        photo: null,
        photos: [],
        position: 0,
        preorder: null,
        priceCents: 1000,
        priceFrom: false,
        requiredCents: requiredChoicesCents(changes.choiceGroups ?? []),
        productNumber: null,
        rating: null,
        relatedButton: null,
        relatedText: '',
        relatedTitle: '',
        salesRank: null,
        searchDescription: '',
        searchTitle: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        stock: null,
        tags: [],
        terms: [],
        text: '',
        unit: DishUnit.Piece,
        textIsIngredients: false,
        descriptionIsIngredients: false,
        usage: '',
        vatClass: null,
        weightGrams: null,
        ...changes,
    };
}

export function samplePackage(changes: Partial<Package> = {}): Package {
    return {
        address: 'samen',
        available: true,
        description: '',
        dishesCents: 3000,
        googleId: 'samen',
        id: 'samen',
        items: [],
        name: 'Samen',
        photo: null,
        position: 0,
        price: { rule: PriceRule.Sum },
        priceCents: 3000,
        salesRank: null,
        requiredCents: 0,
        savingCents: 0,
        searchDescription: '',
        searchTitle: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
        squarePhoto: null,
        subtitle: '',
        unavailableDishIds: [],
        ...changes,
    };
}
