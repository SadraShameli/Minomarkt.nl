import type { ContentBlock } from '~/server/content';

export function firstBlock(
    blocks: readonly ContentBlock[],
    slug: string,
): ContentBlock | null {
    return blocks.find(({ blockType }) => blockType === slug) ?? null;
}

export function otherBlocks(
    blocks: readonly ContentBlock[],
    used: readonly (ContentBlock | null)[],
): ContentBlock[] {
    return blocks.filter((block) => !used.includes(block));
}
