import { MedusaError } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { describe, expect, it } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { nameShortStock } from '../../../src/workflows/stock/name-short-stock.ts';
import {
    DISH,
    DISH_VARIANT,
    itemOf,
    PLACE,
    PretendStock,
} from './pretend-stock.ts';

function shortAt(itemId: string): MedusaError {
    return new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Not enough stock available for item ${itemId} at location ${PLACE}`,
    );
}

function answerTo(stock: PretendStock, error: Error): Promise<unknown> {
    return nameShortStock(stock.scope, async () => {
        throw error;
    }).catch((refusal: unknown) => refusal);
}

describe('stock that Medusa finds too short', () => {
    it('becomes our refusal, with the dish and what is left', async () => {
        const stock = new PretendStock();
        stock.stock(DISH_VARIANT, 1);
        const refusal = await answerTo(stock, shortAt(itemOf(DISH_VARIANT)));
        expect(readProblem(refusal)).toEqual({
            code: ProblemCode.NotEnoughStock,
            values: { item: { id: DISH, name: 'Testgerecht' }, left: 1 },
        });
    });

    it('leaves every other error, and an unknown item, as it is', async () => {
        const stock = new PretendStock();
        const fault = new Error('Invented fault');
        expect(await answerTo(stock, fault)).toBe(fault);
        const unknown = shortAt('item_unknown');
        expect(await answerTo(stock, unknown)).toBe(unknown);
    });

    it('gives the answer when there is enough', async () => {
        const { scope } = new PretendStock();
        expect(await nameShortStock(scope, async () => 'done')).toBe('done');
    });
});
