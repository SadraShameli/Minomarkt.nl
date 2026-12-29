import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import { MEASURING_WORDS } from './measuring-words';
import {
    datedToday,
    Document,
    everyNode,
    type PageChange,
    PageOutcome,
    plainText,
    TextNode,
    wordsOf,
} from './page-text';

const PARAGRAPH = 'Cloudflare';
const NOT_CORRECTED =
    'The sentence that other statistics wait for consent was not found';

const Item = z.looseObject({
    children: z.array(TextNode),
    type: z.literal('listitem'),
});
export function addMeasuring(
    stored: unknown,
    locale: Locale,
    now: Date,
): PageChange {
    const { added, after, before } = MEASURING_WORDS[locale];
    const found = { hasParagraph: false, isCorrected: false, isPresent: false };

    const edited = everyNode(stored, (node) => {
        const item = Item.safeParse(node);
        if (
            item.success &&
            wordsOf(item.data).trimStart().startsWith(PARAGRAPH)
        ) {
            found.hasParagraph = true;
            found.isPresent ||= wordsOf(item.data).includes(added);
            return {
                ...node,
                children: [...item.data.children, plainText(` ${added}`)],
            };
        }
        if (typeof node.text === 'string' && node.text.includes(before)) {
            found.isCorrected = true;
            return { ...node, text: node.text.replace(before, after) };
        }
        return node;
    });
    const parsed = Document.safeParse(edited);
    if (!parsed.success || !found.hasParagraph) {
        return { outcome: PageOutcome.NoSection };
    }
    if (found.isPresent) {
        return { outcome: PageOutcome.Present };
    }
    return datedToday(
        parsed.data,
        locale,
        now,
        found.isCorrected ? [] : [NOT_CORRECTED],
    );
}
