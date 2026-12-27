import * as z from 'zod';

import type { TextNode, TextView } from '~/server/content';

import { anchorsOf } from '~/views/anchors';
import { HEADING_ID } from '~/views/parts/headings';
import type { PageContent } from '~/views/types';

const CONSENT_BLOCK = 'consent-switches';
export const CONSENT_ANCHOR = 'toestemming';

const ITALIC = 2;

const Block = z.object({
    fields: z.object({ blockType: z.string(), id: z.string() }),
});
const Heading = z.object({ [HEADING_ID]: z.string().optional() });
const Letters = z.object({ format: z.number(), text: z.string() });

export interface SplitText {
    readonly introduction: string;
    readonly text: TextView | null;
}

function slantedWords({ children = [] }: TextNode): string {
    const letters = children.map((child) => Letters.safeParse(child).data);
    const isSlanted =
        letters.length > 0 &&
        letters.every((part) => part && (part.format & ITALIC) !== 0);

    return isSlanted
        ? letters
              .map((part) => part?.text ?? '')
              .join('')
              .trim()
        : '';
}

export function splitIntroduction(text: TextView | null): SplitText {
    const [first, ...others] = text?.root.children ?? [];
    const introduction = first?.type === 'paragraph' ? slantedWords(first) : '';

    return text && introduction !== ''
        ? {
              introduction,
              text: { ...text, root: { ...text.root, children: others } },
          }
        : { introduction: '', text };
}

export function consentPlace(
    page: Pick<PageContent, 'blocks' | 'text'>,
): string | null {
    let heading: string | undefined;
    for (const node of page.text?.root.children ?? []) {
        if (node.type === 'heading') {
            heading = Heading.parse(node)[HEADING_ID];
        }
        const block = Block.safeParse(node).data?.fields;
        if (block?.blockType === CONSENT_BLOCK) {
            return heading ?? anchorsOf(page).get(block.id) ?? null;
        }
    }
    const block = page.blocks.find(
        ({ blockType }) => blockType === CONSENT_BLOCK,
    );

    return block ? (anchorsOf(page).get(block.id) ?? null) : null;
}
