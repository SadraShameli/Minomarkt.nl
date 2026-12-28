export const PriceRule = {
    Sum: 'sum',
    Percent: 'percent',
    FixedDiscount: 'fixed_discount',
    FixedPrice: 'fixed_price',
} as const;

export type PriceRule = (typeof PriceRule)[keyof typeof PriceRule];

export const ChoiceKind = {
    Single: 'single',
    Multiple: 'multiple',
} as const;

export type ChoiceKind = (typeof ChoiceKind)[keyof typeof ChoiceKind];

export const TermKind = {
    Allergen: 'allergen',
    Ingredient: 'ingredient',
    Diet: 'diet',
} as const;

export type TermKind = (typeof TermKind)[keyof typeof TermKind];

export const AddressKind = {
    ...TermKind,
    Category: 'category',
    Dish: 'dish',
    Package: 'package',
    Tag: 'tag',
} as const;

export type AddressKind = (typeof AddressKind)[keyof typeof AddressKind];

export const DishUnit = {
    Piece: 'piece',
    Kilo: 'kilo',
} as const;

export type DishUnit = (typeof DishUnit)[keyof typeof DishUnit];

export const CategoryKind = {
    Pizza: 'pizza',
    Calzone: 'calzone',
    Kumpir: 'kumpir',
    TurkishPizza: 'turkish_pizza',
    Wraps: 'wraps',
    Kapsalon: 'kapsalon',
    Platters: 'platters',
    Burgers: 'burgers',
    Salads: 'salads',
    Drinks: 'drinks',
    Desserts: 'desserts',
} as const;

export type CategoryKind = (typeof CategoryKind)[keyof typeof CategoryKind];

export const CategoryPlace = {
    Home: 'home',
    Header: 'header',
    Menu: 'menu',
} as const;

export type CategoryPlace = (typeof CategoryPlace)[keyof typeof CategoryPlace];

export const VersionSubject = {
    Dish: 'dish',
    Package: 'package',
} as const;

export type VersionSubject =
    (typeof VersionSubject)[keyof typeof VersionSubject];

export const DishAvailability = {
    Available: 'available',
    SoldOut: 'sold_out',
    PreorderOpen: 'preorder_open',
    PreorderFull: 'preorder_full',
    PreorderClosed: 'preorder_closed',
    NoPrice: 'no_price',
} as const;

export type DishAvailability =
    (typeof DishAvailability)[keyof typeof DishAvailability];

export const DishLabel = {
    Vegetarian: 'vegetarian',
    Spicy: 'spicy',
} as const;

export type DishLabel = (typeof DishLabel)[keyof typeof DishLabel];
