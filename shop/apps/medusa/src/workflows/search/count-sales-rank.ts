import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';

import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import { readSalesRanks } from './sales-rank.ts';

interface RankRow {
    readonly id: string;
    readonly sales_rank: number | null;
}

interface RankRows {
    readonly dishes: readonly RankRow[];
    readonly packages: readonly RankRow[];
}

const SELECTED = {
    select: ['id', 'product_id', 'sales_rank'],
    take: null,
};

async function writeRanks(
    scope: MedusaContainer,
    { dishes, packages }: RankRows,
): Promise<void> {
    if (dishes.length > 0) {
        await scope
            .resolve<DishService>(DISH_MODULE)
            .updateDishDetails([...dishes]);
    }
    if (packages.length > 0) {
        await scope
            .resolve<PackagesService>(PACKAGES_MODULE)
            .updatePackageDetails([...packages]);
    }
}

function changedRanks(
    rows: readonly (RankRow & { readonly product_id: string })[],
    ranks: ReadonlyMap<string, number>,
): { after: RankRow[]; before: RankRow[] } {
    const changed = rows.filter(
        ({ product_id, sales_rank }) =>
            sales_rank !== (ranks.get(product_id) ?? null),
    );
    return {
        after: changed.map(({ id, product_id }) => ({
            id,
            sales_rank: ranks.get(product_id) ?? null,
        })),
        before: changed.map(({ id, sales_rank }) => ({ id, sales_rank })),
    };
}

export async function readRankChanges(scope: MedusaContainer) {
    const ranks = await readSalesRanks(scope, new Date());
    const [dishRows, packageRows] = await Promise.all([
        scope.resolve<DishService>(DISH_MODULE).listDishDetails({}, SELECTED),
        scope
            .resolve<PackagesService>(PACKAGES_MODULE)
            .listPackageDetails({}, SELECTED),
    ]);
    const dishes = changedRanks(dishRows, ranks);
    const packages = changedRanks(packageRows, ranks);
    return {
        after: { dishes: dishes.after, packages: packages.after },
        before: { dishes: dishes.before, packages: packages.before },
        changed: dishes.after.length + packages.after.length,
    };
}

const writeSalesRanksStep = createStep(
    'write-sales-ranks',
    async (_input: undefined, { container }) => {
        const { after, before, changed } = await readRankChanges(container);
        try {
            await writeRanks(container, after);
        } catch (error) {
            await writeRanks(container, before);
            throw error;
        }
        return new StepResponse({ changed }, before);
    },
    async (before, { container }) => {
        if (before !== undefined) {
            await writeRanks(container, before);
        }
    },
);

export const countSalesRank = createWorkflow(
    'count-sales-rank',
    () => new WorkflowResponse(writeSalesRanksStep()),
);
