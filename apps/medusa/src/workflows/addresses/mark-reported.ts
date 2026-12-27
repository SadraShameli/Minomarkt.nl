import type { MedusaContainer, ProductTypes } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MovedKind } from '@minomarkt/shared/shapes/moved-address';

import { withCatalogueLock } from '~/lib/locks';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { changeCategoryMetadata } from '~/workflows/catalogue/category-metadata';

import type { Thing } from './read-things';

type Told = Pick<Thing, 'address' | 'id' | 'kind' | 'reported'>;

interface MetadataChange extends ProductTypes.UpdateProductTagDTO {
    readonly metadata: { readonly reported_address: string };
}

export interface MarkReportedInput {
    readonly told: readonly Told[];
}

const NOT_REPORTED = '';

async function write(
    scope: MedusaContainer,
    { id, kind }: Told,
    address: string | null,
): Promise<void> {
    const products = scope.resolve(Modules.PRODUCT);
    const change: MetadataChange = {
        metadata: { reported_address: address ?? NOT_REPORTED },
    };
    switch (kind) {
        case MovedKind.Dish:
        case MovedKind.Package: {
            await products.updateProducts(id, change);
            return;
        }
        case MovedKind.Category: {
            await changeCategoryMetadata(scope, id, {
                reported_address: address,
            });
            return;
        }
        case MovedKind.Tag: {
            await products.updateProductTags(id, change);
            return;
        }
        case MovedKind.Term: {
            await scope
                .resolve<DishService>(DISH_MODULE)
                .updateDishTerms({ id, reported_address: address });
        }
    }
}

const writeReported = createStep(
    'write-reported-addresses',
    async ({ told }: MarkReportedInput, { container }) => {
        for (const thing of told) {
            await write(container, thing, thing.address);
        }
        return new StepResponse(told.length, told);
    },
    async (told, { container }) => {
        for (const thing of told ?? []) {
            await write(container, thing, thing.reported);
        }
    },
);

export const markReported = createWorkflow(
    'mark-reported-addresses',
    (input: MarkReportedInput) =>
        new WorkflowResponse(withCatalogueLock(() => writeReported(input))),
);
