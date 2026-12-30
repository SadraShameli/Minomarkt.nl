import * as z from 'zod';

import {
    CategoryKind,
    CategoryPlace,
    DishAvailability,
    DishLabel,
    DishUnit,
    PriceRule,
} from '../values/catalogue.ts';
import { Locale } from '../values/locale.ts';
import { VatClass } from '../values/order.ts';
import { Cents, Day, Id, Moment, Pieces, VatRate } from './basics.ts';
import { Choice, ChoiceGroup, Term } from './choices.ts';
import { ActorInput } from './staff.ts';

const TitleLanguages = z.array(z.enum(Locale)).default([]);
const LocalAddress = z.string().optional();

export const LocalAddresses = z.partialRecord(z.enum(Locale), z.string());
export type LocalAddresses = z.infer<typeof LocalAddresses>;

export const AddressBookOfMenu = z.object({
    current: z.record(Id, LocalAddresses),
});
export type AddressBookOfMenu = z.infer<typeof AddressBookOfMenu>;

export const Photo = z.object({
    id: Id,
    address: z.string(),
    alternativeText: z.string(),
    width: z.int().positive().optional(),
    height: z.int().positive().optional(),
    focus: z
        .object({
            x: z.number().min(0).max(100),
            y: z.number().min(0).max(100),
        })
        .optional(),
});
export type Photo = z.infer<typeof Photo>;

export const Offer = z.object({
    priceCents: Cents,
    wasCents: Cents.nullable(),
    endsAt: Moment.nullable(),
});
export type Offer = z.infer<typeof Offer>;

export const DatedOffer = Offer.extend({
    dishId: Id,
    startsAt: Moment.nullable(),
});
export type DatedOffer = z.infer<typeof DatedOffer>;

export const Preorder = z.object({ day: Day, orderUntil: Moment });
export type Preorder = z.infer<typeof Preorder>;

export const Rating = z.object({
    average: z.number().min(1).max(5),
    count: z.int().positive(),
});
export type Rating = z.infer<typeof Rating>;

export const DishCard = z.object({
    id: Id,
    googleId: Id,
    googleName: z.string().optional(),
    address: z.string(),
    localAddress: LocalAddress,
    name: z.string(),
    text: z.string(),
    photo: Photo.nullable(),
    categoryIds: z.array(Id),
    priceCents: Cents.nullable(),
    priceFrom: z.boolean(),
    requiredCents: Cents.default(0),
    offer: Offer.nullable(),
    unit: z.enum(DishUnit),
    depositCents: Cents,
    labels: z.array(z.enum(DishLabel)),
    terms: z.array(Term),
    availability: z.enum(DishAvailability),
    preorder: Preorder.nullable(),
    hasChoices: z.boolean(),
    onePerOrder: z.boolean(),
    hiddenFromList: z.boolean(),
    rating: Rating.nullable(),
    position: z.int(),
});
export type DishCard = z.infer<typeof DishCard>;

const RelatedButton = z.object({
    text: z.string().min(1),
    address: z.string().min(1),
    opensNewTab: z.boolean(),
});

export const Dish = DishCard.extend({
    textIsIngredients: z.boolean().default(false),
    description: z.string(),
    descriptionIsIngredients: z.boolean().default(false),
    usage: z.string(),
    photos: z.array(Photo),
    tags: z.array(
        z.object({
            id: Id,
            name: z.string(),
            address: z.string(),
            localAddress: LocalAddress,
            titleLanguages: TitleLanguages,
        }),
    ),
    choiceGroups: z.array(ChoiceGroup),
    productNumber: z.string().nullable(),
    weightGrams: z.int().nonnegative().nullable(),
    stock: z.int().nullable(),
    packaged: z.boolean().nullable(),
    vatClass: z.enum(VatClass).nullable(),
    relatedTitle: z.string(),
    relatedText: z.string(),
    relatedButton: RelatedButton.nullable(),
    extraDishIds: z.array(Id),
    salesRank: z.int().nullable(),
    searchTitle: z.string(),
    searchDescription: z.string(),
    titleLanguages: TitleLanguages,
    updatedAt: Moment,
});
export type Dish = z.infer<typeof Dish>;

export const PackagePrice = z.discriminatedUnion('rule', [
    z.object({ rule: z.literal(PriceRule.Sum) }),
    z.object({
        rule: z.literal(PriceRule.Percent),
        percentHundredths: z.int().min(0).max(10_000),
    }),
    z.object({
        rule: z.literal(PriceRule.FixedDiscount),
        discountCents: Cents,
    }),
    z.object({ rule: z.literal(PriceRule.FixedPrice), priceCents: Cents }),
]);
export type PackagePrice = z.infer<typeof PackagePrice>;

export const PackageItem = z.object({
    id: Id,
    dishId: Id,
    pieces: Pieces,
    position: z.int(),
});
export type PackageItem = z.infer<typeof PackageItem>;

export const Package = z.object({
    id: Id,
    googleId: Id,
    googleName: z.string().optional(),
    address: z.string(),
    localAddress: LocalAddress,
    name: z.string(),
    subtitle: z.string(),
    description: z.string(),
    photo: Photo.nullable(),
    squarePhoto: Photo.nullable(),
    items: z.array(PackageItem),
    price: PackagePrice,
    priceCents: Cents.nullable(),
    dishesCents: Cents.nullable(),
    savingCents: Cents,
    requiredCents: Cents.default(0),
    available: z.boolean(),
    unavailableDishIds: z.array(Id),
    position: z.int(),
    salesRank: z.int().nullable(),
    searchTitle: z.string(),
    searchDescription: z.string(),
    titleLanguages: TitleLanguages,
    updatedAt: Moment,
});
export type Package = z.infer<typeof Package>;

const PackageContents = z
    .array(z.object({ dishId: Id, pieces: Pieces }))
    .min(1);

export const PackageLine = z.object({
    key: Id,
    packageId: Id,
    itemId: Id,
    pieces: Pieces,
    name: z.string(),
    price: PackagePrice,
    items: PackageContents,
});
export type PackageLine = z.infer<typeof PackageLine>;

export const OrderedPackage = PackageLine.extend({
    packageId: Id.nullable(),
    itemId: Id.nullable(),
    price: PackagePrice.nullable(),
    items: PackageContents.nullable(),
});
export type OrderedPackage = z.infer<typeof OrderedPackage>;

export const Category = z.object({
    id: Id,
    parentId: Id.nullable(),
    address: z.string(),
    localAddress: LocalAddress,
    name: z.string(),
    shortName: z.string(),
    kind: z.enum(CategoryKind).nullable(),
    text: z.string(),
    photo: Photo.nullable(),
    position: z.int(),
    homePosition: z.int().nullable(),
    hiddenPlaces: z.array(z.enum(CategoryPlace)),
    bestSoldDishIds: z.array(Id).max(4),
    searchTitle: z.string(),
    searchDescription: z.string(),
    titleLanguages: TitleLanguages,
    updatedAt: Moment,
});
export type Category = z.infer<typeof Category>;

export const Menu = z.object({
    dishes: z.array(Dish),
    packages: z.array(Package),
    categories: z.array(Category),
    terms: z.array(Term),
    offers: z.array(DatedOffer).default([]),
    addresses: AddressBookOfMenu.optional(),
});
export type Menu = z.infer<typeof Menu>;

export const DishCardNow = DishCard.pick({
    id: true,
    priceCents: true,
    priceFrom: true,
    requiredCents: true,
    offer: true,
    availability: true,
    preorder: true,
}).extend({ stock: Dish.shape.stock });
export type DishCardNow = z.infer<typeof DishCardNow>;

export const DishNow = DishCardNow.extend({
    choiceGroups: z.array(
        ChoiceGroup.pick({ id: true }).extend({
            choices: z.array(
                Choice.pick({
                    id: true,
                    priceCents: true,
                    startAnswer: true,
                    available: true,
                    stock: true,
                }),
            ),
        }),
    ),
});
export type DishNow = z.infer<typeof DishNow>;

export const PackageNow = Package.pick({
    id: true,
    price: true,
    priceCents: true,
    dishesCents: true,
    savingCents: true,
    requiredCents: true,
    available: true,
    unavailableDishIds: true,
});
export type PackageNow = z.infer<typeof PackageNow>;

export const MenuNow = z.object({
    dishes: z.array(DishCardNow),
    packages: z.array(PackageNow),
});
export type MenuNow = z.infer<typeof MenuNow>;

export const ItemsNow = z.object({
    dishes: z.array(DishNow),
    packages: z.array(PackageNow),
});
export type ItemsNow = z.infer<typeof ItemsNow>;

export const ItemsNowQuestion = z.object({
    ids: z
        .string()
        .transform((ids) => ids.split(','))
        .pipe(z.array(Id)),
});
export type ItemsNowQuestion = z.infer<typeof ItemsNowQuestion>;

export const DishReview = z.object({
    id: Id,
    name: z.string().nullable(),
    stars: z.int().min(1).max(5).nullable(),
    text: z.string(),
    realBuyer: z.boolean(),
    answer: z.string().nullable(),
    at: Moment,
});
export type DishReview = z.infer<typeof DishReview>;

export const DishReviews = z.object({ reviews: z.array(DishReview) });
export type DishReviews = z.infer<typeof DishReviews>;

export const SetVatRateInput = ActorInput.extend({
    vatClass: z.enum(VatClass),
    rate: VatRate,
    validFrom: Day,
});
export type SetVatRateInput = z.infer<typeof SetVatRateInput>;
