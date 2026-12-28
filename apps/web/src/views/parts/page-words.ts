import * as z from 'zod';

import { plainText } from '~/server/content-parts';
import type { ContentBlock, TextView } from '~/server/content-view';
import type { OpenPage } from '~/server/content/pages';

const PartOfPage = z.object({
    address: z.undefined().optional(),
    isShown: z.literal(true).optional(),
    text: z.unknown(),
});

function isText(value: unknown): value is TextView {
    return typeof value === 'object' && value !== null && 'root' in value;
}

function textsOf(block: ContentBlock): unknown[] {
    return [
        block.text,
        ...Object.values(block).map(
            (value) => PartOfPage.safeParse(value).data?.text,
        ),
    ];
}

export function wordsOf({
    blocks,
    text,
}: Pick<OpenPage, 'blocks' | 'text'>): string {
    return [text, ...blocks.flatMap(textsOf)]
        .map((part) => {
            if (isText(part)) {
                return plainText(part.root);
            }
            return typeof part === 'string' ? part : '';
        })
        .join(' ');
}
