import * as z from 'zod';

import type { ContentBlock } from '~/server/content-view';
import { Words } from '~/views/parts/block-values';

const CounterBlock = z.object({
    items: z.array(
        z.object({
            id: z.string(),
            number: z.number().nullable().catch(null),
            prefix: Words,
            suffix: Words,
            text: Words,
        }),
    ),
});

export interface Figure {
    readonly id: string;
    readonly number: number;
    readonly prefix: string;
    readonly suffix: string;
    readonly text: string;
}

export function numberText(number: number): string {
    return String(number).replace('.', ',');
}

export function figuresOf(block: ContentBlock): Figure[] {
    return CounterBlock.parse(block).items.flatMap(({ number, ...words }) =>
        number === null ? [] : [{ ...words, number }],
    );
}
