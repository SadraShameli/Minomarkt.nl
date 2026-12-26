import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { ShopEvent } from '@minomarkt/shared/events';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { HiddenProduct } from '../../lib/hidden-products.ts';

export const PACKAGE_TYPE = 'pakket';

const HIDDEN: readonly string[] = Object.values(HiddenProduct);

const StoredProduct = z.object({
    id: z.string(),
    handle: z.string(),
    type: z.object({ value: z.string() }).nullish(),
});

export interface Subject {
    readonly productId: string;
    readonly subject: VersionSubject;
}

export async function readSubjects(
    scope: MedusaContainer,
    productIds: readonly string[],
): Promise<Subject[]> {
    if (productIds.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product',
            fields: ['id', 'handle', 'type.value'],
            filters: { id: [...productIds] },
        });
    return z
        .array(StoredProduct)
        .parse(data)
        .filter(({ handle }) => !HIDDEN.includes(handle))
        .map(({ id, type }) => ({
            productId: id,
            subject:
                type?.value === PACKAGE_TYPE
                    ? VersionSubject.Package
                    : VersionSubject.Dish,
        }));
}

export async function sendDishChanged(
    scope: MedusaContainer,
    subjects: readonly Subject[],
    eventGroupId?: string,
): Promise<void> {
    if (subjects.length === 0) {
        return;
    }
    const idsOf = (wanted: VersionSubject): string[] =>
        subjects
            .filter(({ subject }) => subject === wanted)
            .map(({ productId }) => productId);
    await scope.resolve(Modules.EVENT_BUS).emit({
        name: ShopEvent.DishChanged,
        data: {
            dishIds: idsOf(VersionSubject.Dish),
            packageIds: idsOf(VersionSubject.Package),
            categoryIds: [],
        },
        metadata: eventGroupId === undefined ? {} : { eventGroupId },
    });
}
