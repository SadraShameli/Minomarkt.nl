import type { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import { MEASURING_WORDS } from './measuring-words';
import {
    datedToday,
    Document,
    plainText,
    type PrivacyChange,
    PrivacyOutcome,
    TextNode,
    wordsOf,
} from './privacy-text';

const PARAGRAPH = 'Cloudflare';
const NOT_CORRECTED =
    'The sentence that other statistics wait for consent was not found';

const Item = z.looseObject({
    children: z.array(TextNode),
    type: z.literal('listitem'),
});
const Branch = z.record(z.string(), z.unknown());

type Change = (node: Record<string, unknown>) => Record<string, unknown>;

function everyNode(value: unknown, change: Change): unknown {
    if (Array.isArray(value)) {
        return value.map((child) => everyNode(child, change));
    }
    const node = Branch.safeParse(value);
    if (!node.success) {
        return value;
    }
    return change(
        Object.fromEntries(
            Object.entries(node.data).map(([key, child]) => [
                key,
                everyNode(child, change),
            ]),
        ),
    );
}

export function addMeasuring(
    stored: unknown,
    locale: Locale,
    now: Date,
): PrivacyChange {
    const { added, after, before } = MEASURING_WORDS[locale];
    let hasParagraph = false;
    let isPresent = false;
    let isCorrected = false;

    const edited = everyNode(stored, (node) => {
        const item = Item.safeParse(node);
        if (
            item.success &&
            wordsOf(item.data).trimStart().startsWith(PARAGRAPH)
        ) {
            hasParagraph = true;
            isPresent ||= wordsOf(item.data).includes(added);
            return {
                ...node,
                children: [...item.data.children, plainText(` ${added}`)],
            };
        }
        if (typeof node.text === 'string' && node.text.includes(before)) {
            isCorrected = true;
            return { ...node, text: node.text.replace(before, after) };
        }
        return node;
    });
    const parsed = Document.safeParse(edited);
    if (!parsed.success || !hasParagraph) {
        return { outcome: PrivacyOutcome.NoSection };
    }
    if (isPresent) {
        return { outcome: PrivacyOutcome.Present };
    }
    return datedToday(
        parsed.data,
        locale,
        now,
        isCorrected ? [] : [NOT_CORRECTED],
    );
}
