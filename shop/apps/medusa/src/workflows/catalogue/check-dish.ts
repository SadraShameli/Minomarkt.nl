import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, ProductStatus } from '@medusajs/framework/utils';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import {
    AlertKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';

import { doEach, doTogether } from '../../lib/do-each.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { subjectOf, subjectText } from '../messages/person-message.ts';
import { AlertPlace, raiseAlertAlone } from '../messages/raise-alert.ts';
import { readDishVariantId } from './dish-variant.ts';
import { readVatClasses } from './require-vat-rate.ts';
import { readSubjects } from './subjects.ts';
import { countedStock, readVariantStock } from './variant-stock.ts';

type DishAlert =
    | typeof AlertKind.DishNoVat
    | typeof AlertKind.PreorderNoLimit;

interface CheckedDish {
    readonly id: string;
    readonly isOnlineOrPlanned: boolean;
    readonly title: string;
}

type FindFaulty = (
    scope: MedusaContainer,
    dishIds: readonly string[],
) => Promise<ReadonlySet<string>>;

const findWithoutVat: FindFaulty = async (scope, dishIds) => {
    const classes = await readVatClasses(scope, dishIds);
    return new Set(dishIds.filter((id) => !classes.has(id)));
};

const findWithoutLimit: FindFaulty = async (scope, dishIds) => {
    const preorders = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails(
            { preorder_day: { $ne: null }, product_id: [...dishIds] },
            { select: ['product_id'] },
        );
    const variants = await Promise.all(
        preorders.map(async ({ product_id: dishId }) => ({
            dishId,
            variantId: await readDishVariantId(scope, dishId),
        })),
    );
    const stock = await readVariantStock(
        scope,
        variants.map(({ variantId }) => variantId),
    );
    return new Set(
        variants
            .filter(
                ({ variantId }) => countedStock(stock.get(variantId)) === null,
            )
            .map(({ dishId }) => dishId),
    );
};

const FIND_FAULTY: Readonly<Record<DishAlert, FindFaulty>> = {
    [AlertKind.DishNoVat]: findWithoutVat,
    [AlertKind.PreorderNoLimit]: findWithoutLimit,
};

function dishText(id: string): string {
    return subjectText({ id, type: VersionSubject.Dish });
}

async function readDishes(
    scope: MedusaContainer,
    productIds: readonly string[] | null,
): Promise<CheckedDish[]> {
    const products = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(productIds === null ? {} : { id: [...productIds] }, {
            select: ['id', 'status', 'title'],
            take: null,
        });
    const ids = products.map(({ id }) => id);
    const [subjects, planned] = await Promise.all([
        readSubjects(scope, ids),
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails(
                { product_id: ids, publish_at: { $ne: null } },
                { select: ['product_id'] },
            ),
    ]);
    const dishIds = new Set(
        subjects
            .filter(({ subject }) => subject === VersionSubject.Dish)
            .map(({ productId }) => productId),
    );
    const plannedIds = new Set(planned.map((row) => row.product_id));
    return products
        .filter(({ id }) => dishIds.has(id))
        .map(({ id, status, title }) => ({
            id,
            isOnlineOrPlanned:
                status === ProductStatus.PUBLISHED || plannedIds.has(id),
            title,
        }));
}

async function checkKind(
    scope: MedusaContainer,
    kind: DishAlert,
    productIds: readonly string[] | null,
): Promise<number> {
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const told = await system.listMessages(
        {
            kind,
            place: AlertPlace.Dashboard,
            ...(productIds && { subject: productIds.map(dishText) }),
        },
        {
            order: { created_at: 'ASC' },
            select: ['id', 'state', 'subject'],
        },
    );
    const last = new Map(
        told.map((alert) => [subjectOf(alert.subject).id, alert] as const),
    );
    const dishes = await readDishes(scope, productIds);
    const faulty = await FIND_FAULTY[kind](
        scope,
        dishes.map(({ id }) => id),
    );
    const solved = [...last].filter(
        ([dishId, { state }]) =>
            state === MessageState.Sent && !faulty.has(dishId),
    );
    if (solved.length > 0) {
        await system.updateMessages(
            solved.map(([, { id }]) => ({
                id,
                state: MessageState.NotNeeded,
            })),
        );
    }
    const untold = dishes.filter(
        ({ id, isOnlineOrPlanned }) =>
            isOnlineOrPlanned &&
            faulty.has(id) &&
            last.get(id)?.state !== MessageState.Sent,
    );
    return doEach(untold, ({ id, title }) => {
        const previous = last.get(id);
        return raiseAlertAlone(scope).run({
            input: {
                kind,
                subject: {
                    id,
                    type: VersionSubject.Dish,
                    ...(previous && { event: previous.id }),
                },
                values: { dishId: id, name: title },
            },
        });
    });
}

export async function checkDishes(
    scope: MedusaContainer,
    productIds: readonly string[] | null = null,
): Promise<Readonly<Record<string, unknown>>> {
    if (productIds?.length === 0) {
        return {};
    }
    return doTogether({
        [AlertKind.DishNoVat]: () =>
            checkKind(scope, AlertKind.DishNoVat, productIds),
        [AlertKind.PreorderNoLimit]: () =>
            checkKind(scope, AlertKind.PreorderNoLimit, productIds),
    });
}
