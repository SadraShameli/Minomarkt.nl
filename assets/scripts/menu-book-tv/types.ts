import * as z from 'zod/mini';

import {
    MenuLabel,
    MenuVariantKey,
    ProductLabelKey,
} from '~/scripts/menu-book-tv/menu';

const ImageDataSchema = z.object({
    url: z.string(),
    width: z.number(),
    height: z.number(),
});

const ToppingSchema = z.object({
    name: z.string(),
    price: z.string(),
});

const ProductOptionSchema = z.object({
    label: z.string(),
    price: z.string(),
    surcharge: z.string(),
});

const ProductOptionGroupSchema = z.object({
    label: z.string(),
    options: z.array(ProductOptionSchema),
});

const MetaOptionGroupSchema = z.object({
    title: z.string(),
    options: z.array(z.string()),
});

const MenuProductSchema = z.object({
    id: z.number(),
    title: z.string(),
    price: z.string(),
    ingredients: z.string(),
    allergens: z.string(),
    toppings: z.array(ToppingSchema),
    labels: z.array(z.enum(ProductLabelKey)),
    optionGroups: z.array(ProductOptionGroupSchema),
    image: z.nullable(ImageDataSchema),
});

const MenuSubsectionSchema = z.object({
    id: z.number(),
    name: z.string(),
    description: z.string(),
    image: z.nullable(ImageDataSchema),
    metaOptions: z.array(MetaOptionGroupSchema),
    products: z.array(MenuProductSchema),
});

const MenuSectionSchema = z.object({
    id: z.number(),
    name: z.string(),
    description: z.string(),
    hasChildren: z.boolean(),
    isTall: z.boolean(),
    subsections: z.array(MenuSubsectionSchema),
});

const OpeningDaySchema = z.object({
    weekday: z.int().check(z.gte(1), z.lte(7)),
    open: z.string(),
    close: z.string(),
    closed: z.boolean(),
});

const OpeningGroupSchema = z.object({
    name: z.string(),
    pickup: z.boolean(),
    days: z.array(OpeningDaySchema),
});

const BusinessDetailsSchema = z.object({
    name: z.string(),
    phone: z.string(),
    email: z.string(),
    street: z.string(),
    postcode: z.string(),
    city: z.string(),
    locality: z.string(),
    deliveryUrl: z.string(),
    storePhoto: z.nullable(ImageDataSchema),
    openingHours: z.array(OpeningGroupSchema),
});

const MenuSettingsSchema = z.object({
    logo: z.string(),
    address: z.string(),
    pickupHost: z.string(),
    deliveryService: z.string(),
    business: BusinessDetailsSchema,
});

const LayoutValuesSchema = z.record(
    z.string(),
    z.union([
        z.array(z.number()),
        z.string(),
        z.boolean(),
        z.nullable(ImageDataSchema),
    ]),
);

const MenuDesignSchema = z.object({
    id: z.number(),
    slug: z.string(),
    title: z.string(),
    variant: z.enum(MenuVariantKey),
    values: LayoutValuesSchema,
});

export const MenuPayloadSchema = z.object({
    settings: MenuSettingsSchema,
    sections: z.array(MenuSectionSchema),
    labels: z.record(z.enum(MenuLabel), z.string()),
    menus: z.array(MenuDesignSchema),
});

export type ImageData = z.infer<typeof ImageDataSchema>;
export type ProductOption = z.infer<typeof ProductOptionSchema>;
export type MenuProduct = z.infer<typeof MenuProductSchema>;
export type MenuSubsection = z.infer<typeof MenuSubsectionSchema>;
export type MenuSection = z.infer<typeof MenuSectionSchema>;
export type OpeningDay = z.infer<typeof OpeningDaySchema>;
export type OpeningGroup = z.infer<typeof OpeningGroupSchema>;
export type BusinessDetails = z.infer<typeof BusinessDetailsSchema>;
export type MenuSettings = z.infer<typeof MenuSettingsSchema>;
export type LayoutValues = z.infer<typeof LayoutValuesSchema>;
export type MenuDesignData = z.infer<typeof MenuDesignSchema>;
export type MenuPayload = z.infer<typeof MenuPayloadSchema>;
