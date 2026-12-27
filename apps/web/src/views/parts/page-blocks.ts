import * as z from 'zod';

import type { ContentBlock, ContentValues } from '~/server/content-view';

const Part = z.looseObject({ isShown: z.boolean().nullish() });

export function firstBlock(
    blocks: readonly ContentBlock[],
    slug: string,
): ContentBlock | null {
    return blocks.find(({ blockType }) => blockType === slug) ?? null;
}

export function neededBlock(
    blocks: readonly ContentBlock[],
    slug: string,
): ContentBlock {
    const block = firstBlock(blocks, slug);
    if (block === null) {
        throw new Error(`The page has no block ${slug}.`);
    }
    return block;
}

export function otherBlocks(
    blocks: readonly ContentBlock[],
    used: readonly (ContentBlock | null)[],
): ContentBlock[] {
    return blocks.filter((block) => !used.includes(block));
}

export function shownPart(value: unknown): ContentValues | null {
    const part = Part.parse(value);
    return part.isShown === false ? null : part;
}
