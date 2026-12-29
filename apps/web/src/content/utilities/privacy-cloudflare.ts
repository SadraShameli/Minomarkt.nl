import type { Locale } from '@minomarkt/shared/values/locale';

import { CLOUDFLARE_WORDS } from './cloudflare-words';
import {
    datedToday,
    Document,
    plainText,
    type PrivacyChange,
    PrivacyOutcome,
    type TextNode,
    wordsOf,
} from './privacy-text';

const POLICY = 'https://www.cloudflare.com/privacypolicy/';
const TURNSTILE_POLICY = 'https://www.cloudflare.com/turnstile-privacy-policy/';
const COMPANY = 'Cloudflare';
const NEXT_TO = 'Backblaze';

function namesItem(name: string) {
    return (item: TextNode) => wordsOf(item).trimStart().startsWith(name);
}

function hasItemOf(nodes: readonly TextNode[], name: string): boolean {
    return nodes.some(
        (node) =>
            (node.type === 'listitem' && namesItem(name)(node)) ||
            hasItemOf(node.children ?? [], name),
    );
}

function link(url: string, words: string): TextNode {
    return {
        children: [plainText(words)],
        direction: null,
        fields: { linkType: 'custom', newTab: false, url },
        format: '',
        indent: 0,
        type: 'link',
        version: 3,
    };
}

function itemIn(locale: Locale): TextNode {
    const { beforePolicy, beforeTurnstile, end, policy } =
        CLOUDFLARE_WORDS[locale];
    return {
        children: [
            plainText(COMPANY, true),
            plainText(beforeTurnstile),
            link(TURNSTILE_POLICY, 'Cloudflare Turnstile'),
            plainText(beforePolicy),
            link(POLICY, policy),
            plainText(end),
        ],
        direction: null,
        format: '',
        indent: 0,
        type: 'listitem',
        value: 1,
        version: 1,
    };
}

export function addCloudflare(
    stored: unknown,
    locale: Locale,
    now: Date,
): PrivacyChange {
    const parsed = Document.safeParse(stored);
    if (!parsed.success) {
        return { outcome: PrivacyOutcome.NoSection };
    }
    const { root } = parsed.data;
    if (hasItemOf(root.children, COMPANY)) {
        return { outcome: PrivacyOutcome.Present };
    }
    const at = root.children.findIndex(
        ({ children, type }) =>
            type === 'list' && children?.some(namesItem(NEXT_TO)),
    );
    const list = root.children[at];
    if (list?.children === undefined) {
        return { outcome: PrivacyOutcome.NoSection };
    }
    const items = list.children.toSpliced(
        list.children.findIndex(namesItem(NEXT_TO)),
        0,
        itemIn(locale),
    );
    const children = root.children.with(at, {
        ...list,
        children: items.map((item, index) => ({ ...item, value: index + 1 })),
    });
    return datedToday(
        { ...parsed.data, root: { ...root, children } },
        locale,
        now,
    );
}
