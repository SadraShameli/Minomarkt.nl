import type { ProductStatus } from '@medusajs/framework/utils';
import { isOwnAddress } from '@minomarkt/shared/own-address';
import { Cents, Day, Id, Moment } from '@minomarkt/shared/shapes/basics';
import { PackagePrice, Photo } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
    ChoiceKind,
    DishUnit,
} from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';
import { z } from 'zod';

export const PRODUCT_STATUS = {
    Draft: 'draft' as ProductStatus.DRAFT,
    Proposed: 'proposed' as ProductStatus.PROPOSED,
    Published: 'published' as ProductStatus.PUBLISHED,
    Rejected: 'rejected' as ProductStatus.REJECTED,
} as const;

const LONGEST_LINE = 255;
const LONGEST_TEXT = 20_000;
const MOST_LINKS = 200;
const MOST_CHOICES = 2000;
const MOST_STOCK = 100_000;
export const DEPOSITS_IN_CENTS = [0, 15, 25] as const;
const HANDLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const Line = z.string().trim().min(1).max(LONGEST_LINE);

const textUpTo = (longest: number) =>
    z
        .string()
        .trim()
        .max(longest)
        .transform((text) => (text === '' ? null : text))
        .nullable();

const OptionalLine = textUpTo(LONGEST_LINE);
const OptionalText = textUpTo(LONGEST_TEXT);

const ExactMoment = Moment.transform((moment) =>
    new Date(moment).toISOString(),
);

const Ids = z
    .array(Id)
    .max(MOST_LINKS)
    .transform((ids) => [...new Set(ids)]);

const Count = z.int().nonnegative();

const Position = Count;

const Handle = z.string().max(LONGEST_LINE).regex(HANDLE);

export const ChosenPhoto = Photo.omit({ id: true }).extend({
    alternativeText: z.string().default(''),
    photo_id: Id.nullable(),
});
export type ChosenPhoto = z.input<typeof ChosenPhoto>;

const Shown = {
    description: OptionalText,
    handle: Handle,
    photos: z.array(ChosenPhoto).max(MOST_LINKS),
    status: z.enum([PRODUCT_STATUS.Draft, PRODUCT_STATUS.Published]),
    title: Line,
};

const Found = {
    position: Position,
    publish_at: ExactMoment.nullable(),
    search_description: OptionalText,
    search_title: OptionalLine,
};

const DishDetailsInput = z.strictObject({
    ...Found,
    deposit_cents: z.literal(DEPOSITS_IN_CENTS),
    extras: Ids,
    hidden: z.boolean(),
    low_stock_at: Count.nullable(),
    mail_note: OptionalText,
    one_per_order: z.boolean(),
    order_until: ExactMoment.nullable(),
    packaged: z.boolean().nullable(),
    preorder_day: Day.nullable(),
    related_address: OptionalText.refine(
        (address) => address === null || isOwnAddress(address),
    ),
    related_button: OptionalLine,
    related_new_tab: z.boolean(),
    related_text: OptionalText,
    related_title: OptionalLine,
    unit: z.enum(DishUnit),
    usage_text: OptionalText,
});

const DishInput = z.strictObject({
    ...Shown,
    allergens_checked: z.boolean(),
    allow_backorder: z.boolean(),
    category_ids: Ids,
    details: DishDetailsInput.partial(),
    price_cents: z.int().positive(),
    product_number: OptionalLine,
    subtitle: OptionalText,
    tag_ids: Ids,
    term_ids: Ids,
    vat_class: z.enum(VatClass),
    weight: Count.nullable(),
});

export const DishChange = DishInput.partial();
export type DishChange = z.infer<typeof DishChange>;

export const NewDish = DishChange.omit({ status: true }).required({
    title: true,
});
export type NewDish = z.infer<typeof NewDish>;

const LinkedPhoto = z.object({ address: Line, photo_id: Id }).nullable();

export const PackageInput = z.strictObject({
    ...Found,
    ...Shown,
    items: z
        .array(z.strictObject({ amount: z.int().min(1), product_id: Id }))
        .min(1)
        .max(MOST_LINKS),
    price: PackagePrice,
    square_photo: LinkedPhoto,
    subtitle: OptionalText,
});
export type PackageInput = z.infer<typeof PackageInput>;

export const PackageChange = PackageInput.partial();
export type PackageChange = z.infer<typeof PackageChange>;

const Stock = Count.max(MOST_STOCK).nullable();

const SeenStock = z.int().nullable().optional();

const ChoiceInput = z.strictObject({
    allergen_ids: Ids,
    available: z.boolean(),
    id: Id.nullable(),
    ingredient_id: Id.nullable(),
    label: Line,
    preselected: z.boolean(),
    price_cents: Cents,
    seen_stock: SeenStock,
    short_text: OptionalLine,
    stock: Stock.optional(),
});
export type ChoiceInput = z.infer<typeof ChoiceInput>;

export const ChoiceGroupInput = z.strictObject({
    choices: z.array(ChoiceInput).min(1).max(MOST_LINKS),
    help_text: OptionalLine,
    kind: z.enum(ChoiceKind),
    maximum: Count,
    minimum: Count,
    position: Position.optional(),
    required: z.boolean(),
    shown_when: z
        .strictObject({
            choice_ids: Ids.pipe(z.array(Id).min(1)),
            group_id: Id,
        })
        .nullable(),
    staff_name: Line,
    title: Line,
});
export type ChoiceGroupInput = z.infer<typeof ChoiceGroupInput>;

export const DishChoicesInput = z.strictObject({
    choices: z
        .array(
            z.strictObject({
                available: z.boolean().nullable(),
                choice_id: Id,
                label: OptionalLine,
                price_cents: Cents.nullable(),
                seen_stock: SeenStock,
                stock: Stock.optional(),
            }),
        )
        .max(MOST_CHOICES)
        .refine(
            (choices) =>
                new Set(choices.map(({ choice_id }) => choice_id)).size ===
                choices.length,
        ),
    group_ids: Ids,
});
export type DishChoicesInput = z.infer<typeof DishChoicesInput>;

export const TermInput = z.strictObject({
    address: Handle,
    description: OptionalText,
    name: Line,
    position: Position.optional(),
});
export type TermInput = z.infer<typeof TermInput>;

export const CategoryInput = z.strictObject({
    hidden_places: z
        .array(z.enum(CategoryPlace))
        .transform((places) => [...new Set(places)]),
    home_name: OptionalLine,
    home_position: z.int().positive().nullable(),
    kind: z.enum(CategoryKind).nullable(),
    photo: LinkedPhoto,
    search_description: OptionalText,
    search_title: OptionalLine,
});
export type CategoryInput = z.infer<typeof CategoryInput>;

export const Confirmed = z.strictObject({ confirmation: z.string().min(1) });
export type Confirmed = z.infer<typeof Confirmed>;

export function confirmedOr<Input>(
    schema: z.ZodType<Input>,
    body: unknown,
): z.ZodType<Confirmed | Input> {
    return Confirmed.safeParse(body).success ? Confirmed : schema;
}

export const ReadVersion = Id.nullable();
