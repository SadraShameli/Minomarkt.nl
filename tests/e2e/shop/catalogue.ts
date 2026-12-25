import { readFileSync } from 'node:fs';
import { z } from 'zod';

import { FILES } from '../server/run.ts';

const SelectionType = {
    Many: 'multi',
    One: 'single',
} as const;

const VISIBLE_OPTIONS = 8;
const EXTRAS = 2;

const optionSchema = z.object({
    cost: z.number().int(),
    isDefault: z.boolean(),
    isLimited: z.boolean(),
    label: z.string(),
    slug: z.string(),
});

const groupSchema = z.object({
    isConditional: z.boolean(),
    isRequired: z.boolean(),
    key: z.string(),
    label: z.string(),
    most: z.number().int(),
    options: z.array(optionSchema),
    type: z.enum(SelectionType),
});

const dishSchema = z.object({
    categoryUrl: z.string(),
    groups: z.array(groupSchema),
    id: z.number().int(),
    isLimited: z.boolean(),
    name: z.string(),
    price: z.number().int(),
    url: z.string(),
});

const packageSchema = z.object({
    id: z.number().int(),
    items: z.array(
        z.object({
            dishId: z.number().int(),
            quantity: z.number().int().positive(),
        }),
    ),
    needsChoices: z.boolean(),
    price: z.number().int(),
    savings: z.number().int(),
    steps: z.array(z.number().int()),
    title: z.string(),
    url: z.string(),
});

export const catalogueSchema = z.object({
    consent: z.object({ cookie: z.string(), refused: z.string() }),
    dishes: z.array(dishSchema),
    packages: z.array(packageSchema),
    pages: z.object({
        cart: z.string(),
        checkout: z.string(),
        home: z.string(),
        shop: z.string(),
    }),
});

const SMALL = 500;

export type Dish = z.infer<typeof dishSchema>;
type Group = z.infer<typeof groupSchema>;
type Option = z.infer<typeof optionSchema>;
export type Package = z.infer<typeof packageSchema>;

export interface Choice {
    group: Group;
    options: readonly Option[];
}

function onSale<T>(found: T | undefined, wish: string): T {
    if (found === undefined) {
        throw new Error(`The shop sells no ${wish}, so this cannot be tested.`);
    }

    return found;
}

function isFree(dish: Dish): boolean {
    return (
        !dish.isLimited &&
        dish.price > 0 &&
        dish.categoryUrl !== '' &&
        dish.groups.every(({ options }) =>
            options.every(({ isLimited }) => !isLimited),
        )
    );
}

function paidExtras({ most, options, type }: Group): readonly Option[] {
    const wanted = most > 0 ? Math.min(EXTRAS, most) : EXTRAS;

    return type === SelectionType.Many
        ? options
              .slice(0, VISIBLE_OPTIONS)
              .filter(({ cost, isDefault }) => cost > 0 && !isDefault)
              .slice(0, wanted)
        : [];
}

function dearestAnswer({ options }: Group): Option | undefined {
    return options.toSorted((a, b) => b.cost - a.cost)[0];
}

export class Catalogue {
    public readonly consent;

    public readonly pages;

    private readonly dishes: readonly Dish[];

    private readonly packages: readonly Package[];

    public constructor(data: z.infer<typeof catalogueSchema>) {
        this.consent = data.consent;
        this.dishes = data.dishes;
        this.packages = data.packages;
        this.pages = data.pages;
    }

    public static stored(): Catalogue {
        return new Catalogue(
            catalogueSchema.parse(
                JSON.parse(readFileSync(FILES.catalogue, 'utf8')) as unknown,
            ),
        );
    }

    public get plainDish(): Dish {
        return onSale(
            this.dishes.find(
                (dish) => isFree(dish) && dish.groups.length === 0,
            ),
            'dish without choices',
        );
    }

    public get smallDish(): Dish {
        return onSale(
            this.dishes.find(
                (dish) =>
                    isFree(dish) &&
                    dish.groups.length === 0 &&
                    dish.price < SMALL,
            ),
            'small dish without choices',
        );
    }

    public get choiceDish(): Dish {
        return onSale(
            this.dishes.find(
                (dish) =>
                    isFree(dish) &&
                    dish.groups.some(
                        ({ isConditional, isRequired, options }) =>
                            isRequired && !isConditional && options.length > 1,
                    ) &&
                    dish.groups.some((group) => paidExtras(group).length > 1),
            ),
            'dish with choices and paid extras',
        );
    }

    public get choicePackage(): Package {
        return onSale(
            this.packages.find(
                ({ items, savings, steps }) =>
                    savings > 0 &&
                    steps.length > 1 &&
                    items.every(({ dishId }) => isFree(this.dish(dishId))),
            ),
            'package with choices in steps',
        );
    }

    public get plainPackage(): Package {
        return onSale(
            this.packages.find(
                ({ items, needsChoices }) =>
                    !needsChoices &&
                    items.every(({ dishId }) => isFree(this.dish(dishId))),
            ),
            'package without choices',
        );
    }

    public dish(id: number): Dish {
        return onSale(
            this.dishes.find((dish) => dish.id === id),
            `dish with number ${id}`,
        );
    }
}

export function dearChoices(dish: Dish): Choice[] {
    return dish.groups
        .filter(({ isConditional }) => !isConditional)
        .flatMap((group) => {
            const answer = group.isRequired ? dearestAnswer(group) : undefined;
            const options =
                group.type === SelectionType.One && answer
                    ? [answer]
                    : paidExtras(group);

            return options.length > 0 ? [{ group, options }] : [];
        });
}
