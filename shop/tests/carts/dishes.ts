import { ChoiceKey, DishKey, PackageKey } from './schema.ts';

export const LOW_RATE = 900;
const HIGH_RATE = 2100;

export const CHOICES = {
    [ChoiceKey.Garlic]: { name: 'Garlic', priceCents: 0 },
    [ChoiceKey.Truffle]: { name: 'Truffle', priceCents: 75 },
    [ChoiceKey.Cheese]: { name: 'Cheese', priceCents: 100 },
    [ChoiceKey.Egg]: { name: 'Egg', priceCents: 125 },
    [ChoiceKey.White]: { name: 'White', priceCents: 0 },
    [ChoiceKey.Brown]: { name: 'Brown', priceCents: 35 },
} as const satisfies Record<ChoiceKey, { name: string; priceCents: number }>;

export const CHOICE_GROUPS = [
    {
        name: 'Sauce',
        dish: DishKey.Grill,
        required: true,
        choices: [ChoiceKey.Garlic, ChoiceKey.Truffle],
    },
    {
        name: 'Extra',
        dish: DishKey.Grill,
        required: false,
        choices: [ChoiceKey.Cheese, ChoiceKey.Egg],
    },
    {
        name: 'Bread',
        dish: DishKey.Toast,
        required: true,
        choices: [ChoiceKey.White, ChoiceKey.Brown],
    },
] as const;

type ExampleDish = {
    name: string;
    priceCents: number;
    vatRate: number;
    depositCents: number;
    usualChoices: ChoiceKey[];
    preorderDay: 'saturday' | 'sunday' | null;
};

const plainDish = {
    vatRate: LOW_RATE,
    depositCents: 0,
    usualChoices: [],
    preorderDay: null,
};

export const DISHES: Record<DishKey, ExampleDish> = {
    [DishKey.Grill]: {
        ...plainDish,
        name: 'Grill',
        priceCents: 1245,
        usualChoices: [ChoiceKey.Garlic],
    },
    [DishKey.Toast]: {
        ...plainDish,
        name: 'Toast',
        priceCents: 795,
        usualChoices: [ChoiceKey.White],
    },
    [DishKey.Soup]: { ...plainDish, name: 'Soup', priceCents: 550 },
    [DishKey.Fries]: { ...plainDish, name: 'Fries', priceCents: 333 },
    [DishKey.MintTea]: { ...plainDish, name: 'Mint tea', priceCents: 295 },
    [DishKey.Beer]: {
        ...plainDish,
        name: 'Beer',
        priceCents: 370,
        vatRate: HIGH_RATE,
        depositCents: 15,
    },
    [DishKey.Wine]: {
        ...plainDish,
        name: 'Wine',
        priceCents: 1899,
        vatRate: HIGH_RATE,
    },
    [DishKey.Sample]: { ...plainDish, name: 'Sample', priceCents: 1 },
    [DishKey.Gift]: { ...plainDish, name: 'Gift', priceCents: 0 },
    [DishKey.Feast]: {
        ...plainDish,
        name: 'Feast',
        priceCents: 2400,
        preorderDay: 'saturday',
    },
    [DishKey.SundayFeast]: {
        ...plainDish,
        name: 'Sunday feast',
        priceCents: 2400,
        preorderDay: 'sunday',
    },
};

export const PACKAGES: Record<PackageKey, { dish: DishKey; pieces: number }[]> =
    {
        [PackageKey.P1]: [
            { dish: DishKey.Grill, pieces: 1 },
            { dish: DishKey.Toast, pieces: 1 },
            { dish: DishKey.MintTea, pieces: 2 },
        ],
        [PackageKey.P2]: [
            { dish: DishKey.Soup, pieces: 2 },
            { dish: DishKey.Beer, pieces: 1 },
        ],
        [PackageKey.P3]: [
            { dish: DishKey.Grill, pieces: 1 },
            { dish: DishKey.Grill, pieces: 1 },
            { dish: DishKey.Fries, pieces: 1 },
        ],
    };
