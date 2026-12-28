import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    EventPriority,
    Modules,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ShopEvent } from '@minomarkt/shared/events';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { HiddenProduct, PACKAGE_TYPE } from '~/lib/hidden-products';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import type { PackagesService } from '~/modules/packages/service';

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
    { withDeleted = false }: { readonly withDeleted?: boolean } = {},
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
            withDeleted,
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

async function packagesWith(
    scope: MedusaContainer,
    dishIds: readonly string[],
): Promise<string[]> {
    if (dishIds.length === 0) {
        return [];
    }
    const items = await scope
        .resolve<PackagesService>(PACKAGES_MODULE)
        .listPackageItems({ product_id: [...dishIds] });
    return items.map(({ package_id }) => package_id);
}

export const GIVES_WAY = { priority: EventPriority.LOWEST } as const;

export async function sendDishChanged(
    scope: MedusaContainer,
    subjects: readonly Subject[],
    eventGroupId?: string,
    categoryIds: readonly string[] = [],
): Promise<void> {
    if (subjects.length === 0 && categoryIds.length === 0) {
        return;
    }
    const idsOf = (wanted: VersionSubject): string[] =>
        subjects
            .filter(({ subject }) => subject === wanted)
            .map(({ productId }) => productId);
    const dishIds = idsOf(VersionSubject.Dish);
    const packageIds = new Set([
        ...idsOf(VersionSubject.Package),
        ...(await packagesWith(scope, dishIds)),
    ]);
    await scope.resolve(Modules.EVENT_BUS).emit(
        {
            name: ShopEvent.DishChanged,
            data: {
                dishIds,
                packageIds: [...packageIds],
                categoryIds: [...categoryIds],
            },
            metadata: eventGroupId === undefined ? {} : { eventGroupId },
        },
        GIVES_WAY,
    );
}

export const tellDishesChanged = createStep(
    'tell-dishes-changed',
    async (
        { productIds }: { productIds: readonly string[] },
        { container, eventGroupId },
    ) => {
        await sendDishChanged(
            container,
            await readSubjects(container, productIds),
            eventGroupId,
        );
        return new StepResponse(null);
    },
);
