import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    MedusaError,
} from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import {
    freePiecesAt,
    readFreePieces,
    readStockItems,
    type StockItem,
} from './stock-levels.ts';

const SHORT_AT_MEDUSA =
    /^Not enough stock available for item (\S+) at location \S+$/;

const ShortAtMedusa = z.object({
    message: z.string().regex(SHORT_AT_MEDUSA),
    type: z.literal(MedusaError.Types.NOT_ALLOWED),
});

const VariantsOfItem = z.array(z.object({ variant_id: z.string() }));

function shortItemId(error: unknown): string | null {
    const short = ShortAtMedusa.safeParse(error);
    return short.success
        ? (SHORT_AT_MEDUSA.exec(short.data.message)?.[1] ?? null)
        : null;
}

async function findStockItem(
    scope: MedusaContainer,
    itemId: string,
): Promise<StockItem | undefined> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant_inventory_item',
            fields: ['variant_id'],
            filters: { inventory_item_id: itemId },
        });
    const items = await readStockItems(
        scope,
        VariantsOfItem.parse(data).map(({ variant_id }) => variant_id),
    );
    return [...items.values()][0];
}

export async function nameShortStock<Result>(
    scope: MedusaContainer,
    work: () => Promise<Result>,
): Promise<Result> {
    try {
        return await work();
    } catch (error) {
        const itemId = shortItemId(error);
        const item =
            itemId === null ? undefined : await findStockItem(scope, itemId);
        if (item === undefined) {
            throw error;
        }
        const free = await readFreePieces(scope, [item]);
        return throwProblem(ProblemCode.NotEnoughStock, {
            item: { id: item.id, name: item.name },
            left: Math.max(0, freePiecesAt(free, item)),
        });
    }
}
