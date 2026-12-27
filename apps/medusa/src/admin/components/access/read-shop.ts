import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { QueryFunctionContext } from '@tanstack/react-query';
import type { z } from 'zod';

import { askShop } from './ask-shop';

interface Reading {
    readonly body?: Readonly<Record<string, unknown>>;
    readonly isOwnRefresh?: boolean;
}

export class RefusedReading extends Error {
    constructor(readonly problem: ShopProblem | null) {
        super(`Refused to read: ${problem?.code ?? 'no reason'}`);
    }
}

export async function readFromShop<Answer>(
    address: `/admin/shop/${string}`,
    schema: z.ZodType<Answer>,
    reading: Reading = {},
): Promise<Answer> {
    const asked = await askShop(address, reading);
    if (!asked.isDone) {
        throw new RefusedReading(asked.problem);
    }
    return schema.parse(asked.answer);
}

export async function findInShop<Answer>(
    address: `/admin/shop/${string}`,
    schema: z.ZodType<Answer>,
    reading?: Reading,
): Promise<Answer | null> {
    try {
        return await readFromShop(address, schema, reading);
    } catch (error) {
        if (
            error instanceof RefusedReading &&
            error.problem?.code === ProblemCode.NotFound
        ) {
            return null;
        }
        throw error;
    }
}

export function repeatOf({
    client,
    queryKey,
}: Pick<QueryFunctionContext, 'client' | 'queryKey'>): Reading {
    return { isOwnRefresh: client.getQueryData(queryKey) !== undefined };
}
