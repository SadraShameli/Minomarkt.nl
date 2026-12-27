import * as z from 'zod';

import { cleanName } from '~/content/fields/address';
import { ANCHOR } from '~/content/page-field-rules';
import type { ContentBlock, TextNode } from '~/server/content';

import { anchorsOf } from '~/views/anchors';
import type { PageContent } from '~/views/types';
import { Words } from './block-values';

export const HEADING_ID = 'id';
const CONTENTS_FROM = 3;
const SECTION_TAG = 'h2';
const NAMELESS = 'deel';

const HeadingNode = z.object({ [HEADING_ID]: z.string().optional() });

export function headingIdOf(node: unknown): string | undefined {
    return HeadingNode.parse(node)[HEADING_ID];
}

const Block = z.looseObject({ blockType: z.string(), id: z.string() });
const BlockTitle = z.object({
    showContent: z.boolean().nullish(),
    title: Words,
});

export interface ReadingSection {
    readonly id: string;
    readonly title: string;
}

type Marked = Pick<PageContent, 'blocks' | 'text'>;

export interface MarkedPage extends Marked {
    readonly sections: readonly ReadingSection[];
}

export function wordsOf(node: TextNode): string {
    return typeof node.text === 'string'
        ? node.text
        : (node.children ?? []).map(wordsOf).join('');
}

function titleOfBlock(block: ContentBlock): string {
    const { data } = BlockTitle.safeParse(block);
    return data === undefined || data.showContent === false ? '' : data.title;
}

export function markSections(page: Marked): MarkedPage {
    const anchors = anchorsOf(page);
    const taken = new Set(anchors.values());
    const sections: ReadingSection[] = [];

    const freeId = (title: string): string => {
        const name = cleanName(title) || NAMELESS;
        let id = name;
        for (let copy = 2; taken.has(id); copy += 1) {
            id = `${name}-${copy}`;
        }
        taken.add(id);
        return id;
    };

    const markBlock = (block: ContentBlock): ContentBlock => {
        const title = titleOfBlock(block);
        if (title === '') {
            return block;
        }
        const id = anchors.get(block.id) ?? freeId(title);
        sections.push({ id, title });
        return { ...block, [ANCHOR]: id };
    };

    const markNode = (node: TextNode): TextNode => {
        if (node.type === 'block') {
            return { ...node, fields: markBlock(Block.parse(node.fields)) };
        }
        if (node.type === 'heading') {
            const title = wordsOf(node).trim();
            if (node.tag !== SECTION_TAG || title === '') {
                return node;
            }
            const id = freeId(title);
            sections.push({ id, title });
            return { ...node, [HEADING_ID]: id };
        }
        return node.children === undefined
            ? node
            : { ...node, children: node.children.map(markNode) };
    };

    const text = page.text && { ...page.text, root: markNode(page.text.root) };
    const blocks = page.blocks.map(markBlock);
    return {
        blocks,
        sections: sections.length >= CONTENTS_FROM ? sections : [],
        text,
    };
}
