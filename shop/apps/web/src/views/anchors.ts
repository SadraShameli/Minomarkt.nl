import * as z from 'zod';

import { ANCHOR } from '~/content/page-field-rules';
import type { ContentBlock, TextNode } from '~/server/content';

import type { PageContent } from './types';

const Block = z.looseObject({ blockType: z.string(), id: z.string() });
const Anchor = z.string().transform((name) => name.replaceAll('#', '').trim());

function blocksIn(node: TextNode): ContentBlock[] {
    if (node.type === 'block') {
        return [Block.parse(node.fields)];
    }
    return (node.children ?? []).flatMap(blocksIn);
}

export function blocksOnPage({
    blocks,
    text,
}: Pick<PageContent, 'blocks' | 'text'>): ContentBlock[] {
    return [...(text ? blocksIn(text.root) : []), ...blocks];
}

export function anchorsOf(
    page: Pick<PageContent, 'blocks' | 'text'>,
): ReadonlyMap<string, string> {
    const taken = new Set<string>();
    const anchors = new Map<string, string>();
    for (const block of blocksOnPage(page)) {
        const anchor = Anchor.safeParse(block[ANCHOR]).data ?? '';
        if (anchor !== '' && !taken.has(anchor)) {
            taken.add(anchor);
            anchors.set(block.id, anchor);
        }
    }
    return anchors;
}
