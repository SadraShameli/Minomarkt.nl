import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type { ChangeOrderInput } from '@minomarkt/shared/shapes/order';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { allInOrder } from '~/lib/do-each';
import { readProblem, throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { readSettings } from '~/modules/system/settings/read';
import {
    nameMissingDish,
    type SaleNow,
    saleOf,
} from '~/workflows/cart/check-line';
import { readPackageForSale } from '~/workflows/cart/package-lines';
import { categoryIdsOf, readDishRows } from '~/workflows/cart/read-cart';
import { readVatOfOrder } from '~/workflows/hooks/tax-day';
import { assembleCatalogue } from '~/workflows/menu/read-catalogue';
import {
    readStoredCatalogue,
    type StoredCatalogue,
} from '~/workflows/menu/stored-catalogue';
import { readOrderRecord, refuseOrder } from '~/workflows/place/change-state';

import { type OrderToChange, readOrderToChange } from './order-to-change';
import {
    keyOfOrder,
    type OrderChange,
    type OrderPlan,
    planChange,
    type SaleForChange,
    withOwnStock,
} from './plan-change';

type PreviewChangeInput = OrderChange &
    Partial<Pick<ChangeOrderInput, 'previewKey'>>;

const CHANGEABLE: ReadonlySet<OrderState> = new Set([
    OrderState.WaitingForPayment,
    OrderState.Received,
    OrderState.Preparing,
]);

const REFUSED_CHANGES: ReadonlySet<string> = new Set([
    'refunded_coupon_without_its_code',
    'refunded_piece_cannot_be_removed',
]);

function assembleSale(stored: StoredCatalogue, now: Date): SaleNow<Dish> {
    return saleOf(stored, assembleCatalogue(stored, now).dishes);
}

async function readSaleForChange(
    scope: MedusaContainer,
    order: OrderToChange,
    { newDishes, newPackages, orderId }: OrderChange,
): Promise<SaleForChange> {
    const packageIds = new Set(newPackages.map(({ packageId }) => packageId));
    const packages = new Map(
        await allInOrder(
            [...packageIds].map(
                async (id) =>
                    [id, await readPackageForSale(scope, id)] as const,
            ),
        ),
    );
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
    const [stored, dishRows, limits, { rates }, profiles] = await Promise.all([
        readStoredCatalogue(scope, null, now, dishIds),
        readDishRows(scope, dishIds),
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
        categoryIds: new Map(
            [...dishRows.values()].map(({ categories, id }) => [
                id,
                categoryIdsOf(categories ?? []),
            ]),
        ),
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
    if (!CHANGEABLE.has(record.state)) {
        return refuseOrder(scope, orderId);
    }
    const order = await readOrderToChange(scope, orderId);
    if (previewKey !== undefined && !previewKey.startsWith(keyOfOrder(order))) {
        return refuseOrder(scope, orderId, ProblemCode.ChangedMeanwhile);
    }
    const facts = await readSaleForChange(scope, order, change);
    try {
        return { order, plan: planChange(order, facts, change) };
    } catch (error) {
        if (error instanceof RangeError && REFUSED_CHANGES.has(error.message)) {
            return refuseOrder(scope, orderId);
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
    { previewKey, ...change }: PreviewChangeInput,
): Promise<ChangePreview> {
    const { plan } = await readChange(scope, change, previewKey);
    return plan.preview;
}
