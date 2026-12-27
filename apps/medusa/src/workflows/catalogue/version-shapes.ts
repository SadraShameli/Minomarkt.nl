import { Cents } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import {
    DishUnit,
    PriceRule,
    VersionSubject,
} from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { PRODUCT_STATUS } from './schemas.ts';

export const SHAPE = 1;

export const text = z.string().nullable();

const moment = z.coerce
    .date()
    .nullable()
    .transform((at) => at?.toISOString() ?? null);

export const PhotoDetails = Photo.omit({ address: true, id: true }).partial();

export const ProductContent = z.object({
    title: z.string(),
    subtitle: text,
    description: text,
    handle: z.string(),
    status: z.enum(PRODUCT_STATUS),
    photos: z.array(
        PhotoDetails.extend({ address: z.string(), photo_id: text }),
    ),
});

const SearchContent = {
    position: z.int(),
    publish_at: moment,
    search_title: text,
    search_description: text,
};

const DetailsOfDish = z.object({
    ...SearchContent,
    packaged: z.boolean().nullable(),
    usage_text: text,
    deposit_cents: Cents,
    preorder_day: text,
    order_until: moment,
    unit: z.enum(DishUnit),
    low_stock_at: z.int().nullable(),
    one_per_order: z.boolean(),
    mail_note: text,
    hidden: z.boolean(),
    related_title: text,
    related_text: text,
    related_button: text,
    related_address: text,
    related_new_tab: z.boolean(),
    extras: z.array(z.string()),
    allergens_checked_by: text,
    allergens_checked_at: moment,
});

const DetailsOfPackage = z.object({
    ...SearchContent,
    subtitle: text,
    square_photo: z
        .object({ photo_id: z.string(), address: z.string() })
        .nullable(),
    price_rule: z.enum(PriceRule),
    value: z.int(),
});

export const DishVersion = ProductContent.extend({
    shape: z.literal(SHAPE),
    subject: z.literal(VersionSubject.Dish),
    weight: z.number().nullable(),
    product_number: text,
    allow_backorder: z.boolean(),
    price_cents: Cents.nullable(),
    vat_class: z.enum(VatClass).nullable(),
    category_ids: z.array(z.string()),
    tag_ids: z.array(z.string()),
    term_ids: z.array(z.string()),
    details: DetailsOfDish.nullable(),
    choice_groups: z.array(
        z.object({ group_id: z.string(), position: z.int() }),
    ),
    choices: z.array(
        z.object({
            choice_id: z.string(),
            label: text,
            price_cents: Cents.nullable(),
            variant_id: text,
        }),
    ),
});
export type DishVersion = z.infer<typeof DishVersion>;

export const PackageVersion = ProductContent.extend({
    shape: z.literal(SHAPE),
    subject: z.literal(VersionSubject.Package),
    details: DetailsOfPackage.nullable(),
    items: z.array(
        z.object({
            product_id: z.string(),
            amount: z.int(),
            position: z.int(),
        }),
    ),
});
export type PackageVersion = z.infer<typeof PackageVersion>;

export const DishContent = DishVersion.extend({ details: DetailsOfDish });
export type DishContent = z.infer<typeof DishContent>;

export const PackageContent = PackageVersion.extend({
    details: DetailsOfPackage,
});
export type PackageContent = z.infer<typeof PackageContent>;

export const VersionContent = z.discriminatedUnion('subject', [
    DishVersion,
    PackageVersion,
]);
export type VersionContent = z.infer<typeof VersionContent>;
