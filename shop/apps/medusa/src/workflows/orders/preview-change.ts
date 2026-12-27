import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem, throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';
import {
    nameMissingDish,
    saleOf,
    type SaleNow,
} from '../cart/check-line.ts';
import {
    type PackageForSale,
    readPackageForSale,
} from '../cart/package-lines.ts';
import { readVatOfOrder } from '../hooks/tax-day.ts';
import { assembleCatalogue } from '../menu/read-catalogue.ts';
import {
    readStoredCatalogue,
    type StoredCatalogue,
} from '../menu/stored-catalogue.ts';
import { readOrderRecord, refuseState } from '../payments/unpaid-order.ts';
import {
    type OrderToChange,
    readOrderToChange,
} from './order-to-change.ts';
import {
    keyOfOrder,
    type OrderChange,
    type OrderPlan,
    planChange,
    type SaleForChange,
    withOwnStock,
} from './plan-change.ts';
import { refuseAsChanged } from './refuse-as-changed.ts';

export type PreviewChangeInput = OrderChange &
    Pick<ChangeOrderInput, 'actor'> &
    Partial<Pick<ChangeOrderInput, 'previewKey'>>;

const CHANGEABLE: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
];

const REFUSED_CHANGES: readonly string[] = [
    'refunded_coupon_without_its_code',
    'refunded_piece_cannot_be_removed',
];

const CategoryPaths = z.array(
    z.object({
        id: z.string(),
        categories: z.array(z.object({ mpath: z.string() })).nullish(),
    }),
);

async function readCategoryIds(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<Map<string, string[]>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'categories.mpath'],
            filters: { id: [...dishIds] },
        });
    return new Map(
        CategoryPaths.parse(data).map(({ categories, id }) => [
            id,
            (categories ?? []).flatMap(({ mpath }) =>
                mpath.split('.').filter(Boolean),
            ),
        ]),
    );
}

function assembleSale(stored: StoredCatalogue, now: Date): SaleNow<Dish> {
    return saleOf(stored, assembleCatalogue(stored, now).dishes);
}

async function readSaleForChange(
    scope: MedusaContainer,
    order: OrderToChange,
    { newDishes, newPackages, orderId }: OrderChange,
): Promise<SaleForChange> {
    const packages = new Map<string, PackageForSale>();
    for (const { packageId } of newPackages) {
        if (!packages.has(packageId)) {
            packages.set(packageId, await readPackageForSale(scope, packageId));
        }
    }
    const dishIds = [
        ...new Set([
            ...order.lines.map(({ dishId }) => dishId),
            ...newDishes.map(({ dishId }) => dishId),
            ...[...packages.values()].flatMap(({ items }) =>
                items.map(({ dishId }) => dishId),
            ),
        ]),
    ];
    const now = new Date();
    const [stored, categoryIds, limits, { rates }, profiles] =
        await Promise.all([
            readStoredCatalogue(scope, null, now, dishIds),
            readCategoryIds(scope, dishIds),
            readSettings(SettingGroup.Ordering),
            readVatOfOrder(scope, orderId),
            order.customerId === null
                ? []
                : scope
                      .resolve<PeopleService>(PEOPLE_MODULE)
                      .listCustomerProfiles(
                          { customer_id: order.customerId },
                          { take: 1 },
                      ),
        ]);
    return {
        allergenIdsToAvoid: profiles[0]?.allergens ?? [],
        categoryIds,
        limits,
        packages,
        rates,
        sale: assembleSale(
            {
                ...stored,
                stock: withOwnStock(
                    stored.stock,
                    order.lines,
                    assembleSale(stored, now),
                ),
            },
            now,
        ),
    };
}

export async function readChange(
    scope: MedusaContainer,
    change: OrderChange,
    previewKey?: string,
): Promise<{ readonly order: OrderToChange; readonly plan: OrderPlan }> {
    const { orderId } = change;
    const record = await readOrderRecord(scope, orderId);
    if (!CHANGEABLE.includes(record.state)) {
        return refuseState(scope, record);
    }
    const order = await readOrderToChange(scope, orderId);
    if (
        previewKey !== undefined &&
        !previewKey.startsWith(keyOfOrder(order))
    ) {
        return refuseAsChanged(scope, orderId);
    }
    const facts = await readSaleForChange(scope, order, change);
    try {
        return { order, plan: planChange(order, facts, change) };
    } catch (error) {
        if (
            error instanceof RangeError &&
            REFUSED_CHANGES.includes(error.message)
        ) {
            return refuseState(scope, record);
        }
        const problem = readProblem(error);
        if (problem !== null) {
            const { code, values } = await nameMissingDish(scope, problem);
            throwProblem(code, values);
        }
        throw error;
    }
}

export async function previewChange(
    scope: MedusaContainer,
    { actor, previewKey, ...change }: PreviewChangeInput,
): Promise<ChangePreview> {
    if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    const { plan } = await readChange(scope, change, previewKey);
    return plan.preview;
}
