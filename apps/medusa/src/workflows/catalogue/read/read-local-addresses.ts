import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, toHandle } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AddressKind } from '@minomarkt/shared/values/catalogue';
import {
    DEFAULT_LOCALE,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';

import type { PlacedThing } from '../plan-local-addresses';

export type OtherLocale = Exclude<Locale, typeof DEFAULT_LOCALE>;

export interface LocalAddressesForOwner {
    readonly addresses: Readonly<Record<OtherLocale, string | null>>;
}

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

const Products = z.array(
    z.object({
        handle: z.string(),
        id: z.string(),
        type: z.object({ value: z.string() }).nullish(),
    }),
);
const Categories = z.array(z.object({ handle: z.string(), id: z.string() }));
const Tags = z.array(z.object({ id: z.string(), value: z.string() }));

export const OTHER_LOCALES = LOCALES.filter(
    (locale): locale is OtherLocale => locale !== DEFAULT_LOCALE,
);

async function readRows<Rows extends z.ZodType>(
    scope: MedusaContainer,
    shape: Rows,
    entity: string,
    fields: string[],
): Promise<z.output<Rows>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity, fields });
    return shape.parse(data);
}

export async function readThingsOfKind(
    scope: MedusaContainer,
    kind: AddressKind,
): Promise<PlacedThing[]> {
    switch (kind) {
        case AddressKind.Dish:
        case AddressKind.Package: {
            const products = await readRows(scope, Products, 'product', [
                'id',
                'handle',
                'type.value',
            ]);
            return products
                .filter(
                    ({ handle, type }) =>
                        !HIDDEN.includes(handle) &&
                        (type?.value === PACKAGE_TYPE) ===
                            (kind === AddressKind.Package),
                )
                .map(({ handle, id }) => ({ address: handle, id }));
        }
        case AddressKind.Category: {
            const categories = await readRows(
                scope,
                Categories,
                'product_category',
                ['id', 'handle'],
            );
            return categories.map(({ handle, id }) => ({
                address: handle,
                id,
            }));
        }
        case AddressKind.Tag: {
            const tags = await readRows(scope, Tags, 'product_tag', [
                'id',
                'value',
            ]);
            return tags.map(({ id, value }) => ({
                address: toHandle(value),
                id,
            }));
        }
        case AddressKind.Allergen:
        case AddressKind.Diet:
        case AddressKind.Ingredient: {
            const terms = await scope
                .resolve<DishService>(DISH_MODULE)
                .listDishTerms({ kind });
            return terms.map(({ address, id }) => ({ address, id }));
        }
    }
}

export async function requireThing(
    scope: MedusaContainer,
    kind: AddressKind,
    id: string,
): Promise<{
    readonly thing: PlacedThing;
    readonly things: readonly PlacedThing[];
}> {
    const things = await readThingsOfKind(scope, kind);
    const thing =
        things.find((one) => one.id === id) ??
        throwProblem(ProblemCode.NotFound, {});
    return { thing, things };
}

export async function readLocalAddresses(
    scope: MedusaContainer,
    kind: AddressKind,
    id: string,
): Promise<LocalAddressesForOwner> {
    await requireThing(scope, kind, id);
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listLocalAddresses({ is_current: true, kind, thing_id: id });
    const addressIn = (locale: OtherLocale): string | null =>
        rows.find((row) => row.locale === locale)?.address ?? null;
    return {
        addresses: {
            ar: addressIn('ar'),
            de: addressIn('de'),
            en: addressIn('en'),
            fa: addressIn('fa'),
            pl: addressIn('pl'),
            tr: addressIn('tr'),
            uk: addressIn('uk'),
        },
    };
}

export async function isLocalAddressTaken(
    scope: MedusaContainer,
    kinds: readonly AddressKind[],
    address: string,
    ownId: string | null,
): Promise<boolean> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listLocalAddresses({ address, is_current: true, kind: [...kinds] });
    return rows.some(({ thing_id }) => thing_id !== ownId);
}
