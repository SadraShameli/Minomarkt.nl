import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { z } from 'zod';

import { LineNotes } from './read-cart';

export interface LineToCopy {
    readonly lineId: string;
    readonly position: number;
}

export interface LinesToCopy {
    readonly cartId: string;
    readonly lines: readonly LineToCopy[];
}

const Text = z
    .string()
    .nullish()
    .transform((text) => text ?? undefined);

const StoredLine = z.object({
    id: z.string(),
    title: z.string(),
    subtitle: Text,
    thumbnail: Text,
    quantity: z.number(),
    product_id: Text,
    product_title: Text,
    product_description: Text,
    product_subtitle: Text,
    product_type: Text,
    product_type_id: Text,
    product_collection: Text,
    product_handle: Text,
    variant_id: Text,
    variant_sku: Text,
    variant_barcode: Text,
    variant_title: Text,
    requires_shipping: z.boolean(),
    is_discountable: z.boolean(),
    is_tax_inclusive: z.boolean(),
    is_custom_price: z.boolean(),
    unit_price: z.number(),
    metadata: LineNotes,
    tax_lines: z
        .array(
            z.object({
                code: z.string(),
                description: Text,
                provider_id: Text,
                rate: z.number(),
                tax_rate_id: Text,
            }),
        )
        .nullish(),
});

async function copyLines(
    scope: MedusaContainer,
    { cartId, lines }: LinesToCopy,
): Promise<string[]> {
    if (lines.length === 0) {
        return [];
    }
    const service = scope.resolve(Modules.CART);
    const stored = z
        .array(StoredLine)
        .parse(
            await service.listLineItems(
                { id: lines.map(({ lineId }) => lineId) },
                { relations: ['tax_lines'], take: lines.length },
            ),
        );
    const added = await service.addLineItems(
        cartId,
        lines.map(({ lineId, position }) => {
            const line = stored.find(({ id }) => id === lineId);
            if (line === undefined) {
                throw new Error(`Line ${lineId} is gone while it is copied.`);
            }
            const { id: _, metadata, tax_lines: taxLines, ...item } = line;
            return {
                ...item,
                metadata: { ...metadata, position, words: null },
                tax_lines: taxLines ?? [],
            };
        }),
    );
    return added.map(({ id }) => id);
}

export const copyLinesStep = createStep(
    'copy-lines',
    async (lines: LinesToCopy, { container }) => {
        const added = await copyLines(container, lines);
        return new StepResponse(undefined, added);
    },
    async (added, { container }) => {
        if (added && added.length > 0) {
            await container.resolve(Modules.CART).softDeleteLineItems(added);
        }
    },
);
